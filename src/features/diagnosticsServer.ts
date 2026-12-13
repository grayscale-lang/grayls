import {
  Connection,
  TextDocumentChangeEvent,
  TextDocuments,
} from 'vscode-languageserver/node';
import { TextDocument } from 'vscode-languageserver-textdocument';
import { startCheck } from './diagnostics';

// Debounce timer per document URI
const timers = new Map<string, ReturnType<typeof setTimeout>>();

export function registerDiagnostics(
  connection: Connection,
  documents: TextDocuments<TextDocument>,
): void {
  // Cancel function of the running check per document URI
  const running = new Map<string, () => void>();

  function cancel(uri: string): void {
    const timer = timers.get(uri);
    if (timer) { clearTimeout(timer); timers.delete(uri); }
    running.get(uri)?.();
    running.delete(uri);
  }

  function validate(doc: TextDocument): void {
    const uri = doc.uri;
    cancel(uri);

    timers.set(
      uri,
      setTimeout(() => {
        timers.delete(uri);
        running.set(uri, startCheck(doc.getText(), uri, (diagnostics) => {
          // Feature modules use plain numeric severities; both values match LSP.
          connection.sendDiagnostics({ uri, diagnostics: diagnostics as never });
        }));
      }, 300),
    );
  }

  documents.onDidOpen((e: TextDocumentChangeEvent<TextDocument>) => validate(e.document));
  documents.onDidSave((e: TextDocumentChangeEvent<TextDocument>) => validate(e.document));
  documents.onDidChangeContent((e: TextDocumentChangeEvent<TextDocument>) => validate(e.document));

  documents.onDidClose((e: TextDocumentChangeEvent<TextDocument>) => {
    cancel(e.document.uri);
    // Clear diagnostics when file is closed
    connection.sendDiagnostics({ uri: e.document.uri, diagnostics: [] });
  });

  // Stop running checks and remove their files when the server exits. A signal
  // ends the process without an 'exit' event unless it is turned into one.
  process.on('exit', () => running.forEach(stop => stop()));
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) {
    process.on(signal, () => process.exit());
  }
}
