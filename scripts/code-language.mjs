import ts from "typescript"

const TYPE_SYNTAX = new Set([
  ts.SyntaxKind.AsExpression,
  ts.SyntaxKind.SatisfiesExpression,
  ts.SyntaxKind.NonNullExpression,
  ts.SyntaxKind.InterfaceDeclaration,
  ts.SyntaxKind.TypeAliasDeclaration,
  ts.SyntaxKind.EnumDeclaration,
  ts.SyntaxKind.ModuleDeclaration,
  ts.SyntaxKind.TypeParameter,
])

function hasTypeSyntax(node) {
  return (
    ts.isTypeNode(node) ||
    TYPE_SYNTAX.has(node.kind) ||
    Boolean(ts.forEachChild(node, hasTypeSyntax))
  )
}

export function isPlainJavaScript(code) {
  const { diagnostics } = ts.transpileModule(code, {
    fileName: "example.jsx",
    reportDiagnostics: true,
    compilerOptions: {
      allowJs: true,
      jsx: ts.JsxEmit.Preserve,
      module: ts.ModuleKind.ESNext,
      target: ts.ScriptTarget.ESNext,
    },
  })
  if (diagnostics?.length) return false
  return !hasTypeSyntax(
    ts.createSourceFile("example.tsx", code, ts.ScriptTarget.ESNext)
  )
}
