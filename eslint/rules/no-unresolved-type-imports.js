/** eslint-plugin-import skips type-only declarations. Resolve those with the same
 * TypeScript resolver while keeping the tooling compatible with Node 22.12. */
export function noUnresolvedTypeImports(resolver) {
  return {
    meta: {
      type: 'problem',
      schema: [],
      messages: { unresolved: "Unable to resolve type import '{{module}}'." },
    },
    create(context) {
      function check(node) {
        if (!node.source || (node.importKind !== 'type' && node.exportKind !== 'type')) {
          return
        }
        const result = resolver.resolve(node.source.value, context.filename)
        if (!result.found) {
          context.report({
            node: node.source,
            messageId: 'unresolved',
            data: { module: node.source.value },
          })
        }
      }
      return {
        ImportDeclaration: check,
        ExportNamedDeclaration: check,
        ExportAllDeclaration: check,
      }
    },
  }
}
