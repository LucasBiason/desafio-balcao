import { existsSync, realpathSync, statSync } from 'node:fs'
import { isAbsolute, join, relative, resolve, sep } from 'node:path'

const extensions = ['.ts', '.tsx', '.mts', '.cts', '.js', '.jsx', '.mjs', '.cjs']
const unusedCodes = new Set([6133, 6138, 6192, 6196, 6198, 6199])
const suppression = /eslint-disable(?:-line|-next-line)?\b|@ts-(?:ignore|expect-error|nocheck)\b/

function inside(parent, file) {
  if (!file) return false
  const child = relative(parent, file)
  return child === '' || (!isAbsolute(child) && child !== '..' && !child.startsWith('..' + sep))
}

function physical(file) {
  return existsSync(file) ? realpathSync(file) : resolve(file)
}

export function projectFiles(ts, directory) {
  const source = join(directory, 'src')
  const exclusions = ['node_modules', 'dist', 'coverage', '.vite'].map(name => join(directory, name))
  const files = new Set(ts.sys.readDirectory(directory, extensions, exclusions).map(physical))
  for (const file of ts.sys.readDirectory(source, extensions)) files.add(physical(file))
  return [...files]
}

function filePosition(source, node) {
  return source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1
}

function emitCompiler(ts, diagnostics, configPath, report) {
  for (const diagnostic of diagnostics) {
    const line = diagnostic.file && diagnostic.start !== undefined
      ? diagnostic.file.getLineAndCharacterOfPosition(diagnostic.start).line + 1
      : undefined
    const gate = unusedCodes.has(diagnostic.code) ? 'G2' : 'G1'
    const message = 'TS' + diagnostic.code + ' ' + ts.flattenDiagnosticMessageText(diagnostic.messageText, ' ')
    report(gate, diagnostic.file?.fileName ?? configPath, message, line)
  }
}

function visit(ts, node, action) {
  action(node)
  ts.forEachChild(node, child => visit(ts, child, action))
}

function unwrapped(ts, expression) {
  if (!expression) return expression
  if (ts.isParenthesizedExpression(expression) || ts.isAsExpression(expression)
    || ts.isTypeAssertionExpression(expression) || ts.isNonNullExpression(expression)
    || ts.isSatisfiesExpression(expression)) {
    return unwrapped(ts, expression.expression)
  }
  return expression
}

function textValue(ts, expression, checker, seen = new Set()) {
  expression = unwrapped(ts, expression)
  if (!expression) return undefined
  if (ts.isStringLiteralLike(expression)) return expression.text
  if (ts.isIdentifier(expression)) {
    const declaration = checker.getSymbolAtLocation(expression)?.valueDeclaration
    if (declaration && ts.isVariableDeclaration(declaration) && declaration.initializer
      && (declaration.parent.flags & ts.NodeFlags.Const) && !seen.has(declaration)) {
      seen.add(declaration)
      const value = textValue(ts, declaration.initializer, checker, seen)
      seen.delete(declaration)
      if (value !== undefined) return value
    }
  }
  if (ts.isTemplateExpression(expression)) {
    let text = expression.head.text
    for (const span of expression.templateSpans) {
      const part = textValue(ts, span.expression, checker, seen)
      if (part === undefined) return undefined
      text += part + span.literal.text
    }
    return text
  }
  if (ts.isBinaryExpression(expression) && expression.operatorToken.kind === ts.SyntaxKind.PlusToken) {
    const left = textValue(ts, expression.left, checker, seen)
    const right = textValue(ts, expression.right, checker, seen)
    if (left !== undefined && right !== undefined) return left + right
  }
  const type = checker.getTypeAtLocation(expression)
  if (type.isStringLiteral()) return type.value
  return undefined
}

function propertyName(ts, node, checker) {
  if (ts.isPropertyAccessExpression(node)) return node.name.text
  if (ts.isElementAccessExpression(node)) return textValue(ts, node.argumentExpression, checker)
  return undefined
}

// Siga o símbolo da declaração, sem confundir aliases homônimos de outros escopos.
function isRequire(ts, expression, checker, seen = new Set()) {
  expression = unwrapped(ts, expression)
  if (!expression || seen.has(expression)) return false
  seen.add(expression)
  if (ts.isIdentifier(expression) || ts.isCallExpression(expression)) {
    // Inclui aliases tipados e o retorno de createRequire(import.meta.url).
    const symbol = checker.getTypeAtLocation(expression).getSymbol()
    if (symbol?.name === 'Require' && symbol.declarations?.some(d => d.getSourceFile().isDeclarationFile)) return true
  }
  if (ts.isIdentifier(expression)) {
    if (expression.text === 'require') return true
    const declaration = checker.getSymbolAtLocation(expression)?.valueDeclaration
    return Boolean(declaration && ts.isVariableDeclaration(declaration)
      && (declaration.parent.flags & ts.NodeFlags.Const)
      && isRequire(ts, declaration.initializer, checker, seen))
  }
  return propertyName(ts, expression, checker) === 'require'
    && ts.isIdentifier(expression.expression) && expression.expression.text === 'module'
}

function moduleSpecifier(ts, node, checker) {
  if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) return node.moduleSpecifier
  if (ts.isImportEqualsDeclaration(node) && ts.isExternalModuleReference(node.moduleReference)) {
    return node.moduleReference.expression
  }
  if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument)) return node.argument.literal
  if (ts.isCallExpression(node)
    && (node.expression.kind === ts.SyntaxKind.ImportKeyword || isRequire(ts, node.expression, checker))) {
    return node.arguments[0]
  }
  return undefined
}

function resolveImport(ts, specifier, importer, options, cache) {
  // Vite interpreta ?raw, ?url e fragmentos depois de localizar o arquivo.
  if (specifier.startsWith('.') || isAbsolute(specifier)) specifier = specifier.split(/[?#]/, 1)[0]
  const resolved = ts.resolveModuleName(specifier, importer, options, ts.sys, cache).resolvedModule
  if (resolved) return physical(resolved.resolvedFileName)
  if (specifier.startsWith('.') || isAbsolute(specifier)) {
    const target = resolve(importer, '..', specifier)
    if (existsSync(target) && statSync(target).isFile()) return physical(target)
  }
  return undefined
}

function fromPackage(specifier, target, name) {
  return specifier === name || specifier.startsWith(name + '/')
    || Boolean(target?.split(sep).join('/').includes('/node_modules/' + name + '/'))
}

function isImportMeta(ts, expression) {
  return Boolean(expression && ts.isMetaProperty(expression)
    && expression.keywordToken === ts.SyntaxKind.ImportKeyword && expression.name.text === 'meta')
}

function processSpecifier(specifier) {
  return specifier === 'node:process' || specifier === 'process'
}

function environmentReader(ts, node, checker, api, aliases) {
  const isBase = expression => {
    expression = unwrapped(ts, expression)
    if (!expression) return false
    if (ts.isIdentifier(expression)) {
      return (api && expression.text === 'process') || aliases.has(checker.getSymbolAtLocation(expression))
    }
    if (!api) return isImportMeta(ts, expression)
    if (ts.isAwaitExpression(expression)) return isBase(expression.expression)
    if (ts.isCallExpression(expression)) return processSpecifier(textValue(ts, moduleSpecifier(ts, expression, checker), checker))
    if (propertyName(ts, expression, checker) === 'default') return isBase(expression.expression)
    return (ts.isPropertyAccessExpression(expression) || ts.isElementAccessExpression(expression))
      && propertyName(ts, expression, checker) === 'process' && ts.isIdentifier(expression.expression)
      && ['global', 'globalThis'].includes(expression.expression.text)
  }

  if (ts.isPropertyAccessExpression(node) || ts.isElementAccessExpression(node)) {
    return propertyName(ts, node, checker) === 'env' && isBase(node.expression)
  }
  if (ts.isQualifiedName(node)) return node.right.text === 'env' && isBase(node.left)
  if (api && ts.isImportTypeNode(node) && node.qualifier?.getText() === 'env') {
    return processSpecifier(textValue(ts, moduleSpecifier(ts, node, checker), checker))
  }
  if (api && (ts.isImportDeclaration(node) || ts.isExportDeclaration(node))
    && processSpecifier(textValue(ts, node.moduleSpecifier, checker))) {
    if (ts.isExportDeclaration(node) && !node.exportClause) return true
    const bindings = ts.isImportDeclaration(node) ? node.importClause?.namedBindings : node.exportClause
    return Boolean(bindings && (ts.isNamedImports(bindings) || ts.isNamedExports(bindings))
      && bindings.elements.some(element => (element.propertyName ?? element.name).text === 'env'))
  }
  // O primeiro parâmetro de .then recebe o módulo importado. O símbolo
  // distingue esse parâmetro de outros callbacks com nomes iguais.
  let binding
  if (ts.isVariableDeclaration(node) && isBase(node.initializer)) {
    binding = node.name
  } else if (api && ts.isCallExpression(node) && propertyName(ts, node.expression, checker) === 'then'
    && isBase(node.expression.expression)) {
    const callback = unwrapped(ts, node.arguments[0])
    if (callback && (ts.isArrowFunction(callback) || ts.isFunctionExpression(callback))) {
      binding = callback.parameters[0]?.name
    }
  }
  if (!binding) return false
  if (ts.isIdentifier(binding)) aliases.add(checker.getSymbolAtLocation(binding))
  if (ts.isObjectBindingPattern(binding)) {
    for (const element of binding.elements) {
      const key = element.propertyName ?? element.name
      const name = ts.isComputedPropertyName(key) ? textValue(ts, key.expression, checker) : key.text
      if (name === 'env') return true
      if (api && name === 'default' && ts.isIdentifier(element.name)) aliases.add(checker.getSymbolAtLocation(element.name))
    }
  }
  return false
}

function processImports(ts, source, checker) {
  const names = new Set()
  for (const node of source.statements) {
    if (ts.isImportEqualsDeclaration(node) && processSpecifier(textValue(ts, moduleSpecifier(ts, node, checker), checker))) {
      names.add(checker.getSymbolAtLocation(node.name))
    }
    if (!ts.isImportDeclaration(node) || !processSpecifier(textValue(ts, node.moduleSpecifier, checker))) continue
    if (node.importClause?.name) names.add(checker.getSymbolAtLocation(node.importClause.name))
    const bindings = node.importClause?.namedBindings
    if (bindings && ts.isNamespaceImport(bindings)) names.add(checker.getSymbolAtLocation(bindings.name))
    if (bindings && ts.isNamedImports(bindings)) {
      for (const item of bindings.elements) {
        if (item.propertyName?.text === 'default') names.add(checker.getSymbolAtLocation(item.name))
      }
    }
  }
  return names
}

function loopbackLiteral(ts, node) {
  if (!ts.isStringLiteralLike(node) && !ts.isTemplateExpression(node)) return false
  const text = ts.isTemplateExpression(node) ? node.head.text : node.text
  if (!/^(?:(?:https?|wss?):)?\/\//i.test(text)) return false
  try {
    const host = new URL(text, 'http://example.invalid').hostname
    return host === 'localhost' || host.endsWith('.localhost') || /^127\.(?:\d{1,3}\.){2}\d{1,3}$/.test(host) || host === '[::1]'
  } catch {
    return false
  }
}

function lintComments(ts, source, report) {
  if (!suppression.test(source.text)) return
  // Use os limites dos tokens já analisados. Um scanner solto pode confundir
  // o final de um template com o início de outra string e pular o comentário.
  function checkComment(start, end) {
    if (!suppression.test(source.text.slice(start, end))) return
    const line = source.getLineAndCharacterOfPosition(start).line + 1
    report('G2', source.fileName, 'comentário de supressão não permitido', line)
  }
  function inspect(node) {
    if (ts.isToken(node)) {
      ts.forEachLeadingCommentRange(source.text, node.pos, checkComment)
      ts.forEachTrailingCommentRange(source.text, node.end, checkComment)
    } else {
      for (const child of node.getChildren(source)) inspect(child)
    }
  }
  inspect(source)
}

// noUnusedLocals dispensa alguns aliases com "_". Compare o símbolo local
// com seus usos, inclusive abreviações de objeto, tipos e reexportações.
function lintImportAliases(ts, source, checker, emit) {
  const imports = new Map()
  const used = new Set()
  visit(ts, source, node => {
    if (!ts.isIdentifier(node) || !node.text.startsWith('_')) return
    const parent = node.parent
    const symbol = checker.getSymbolAtLocation(node)
    if (!symbol) return
    if (ts.isImportSpecifier(parent) || ts.isImportClause(parent) || ts.isNamespaceImport(parent)
      || ts.isImportEqualsDeclaration(parent)) {
      if (parent.name === node && !(ts.getCombinedModifierFlags(parent) & ts.ModifierFlags.Export)) {
        imports.set(symbol, node)
      }
    } else if (ts.isShorthandPropertyAssignment(parent)) {
      used.add(checker.getShorthandAssignmentValueSymbol(parent))
    } else if (ts.isExportSpecifier(parent)) {
      used.add(checker.getExportSpecifierLocalTargetSymbol(parent))
    } else {
      used.add(symbol)
    }
  })
  for (const [symbol, node] of imports) {
    if (!used.has(symbol)) emit('G2', 'import sem uso: ' + node.text, node)
  }
}

function analyzeSource(ts, source, paths, checker, options, cache, graph, optional, report) {
  const file = physical(source.fileName)
  const inApi = inside(paths.apiSource, file)
  const inWeb = inside(paths.webSource, file)
  const inHttp = inside(paths.http, file)
  const inService = inside(paths.services, file)
  const inDomain = inside(paths.domain, file)
  const inIntegration = inside(paths.integrations, file)
  const checksEnv = inApi && !inside(paths.apiConfig, file) || inWeb && !inside(paths.webConfig, file)
  const aliases = inApi ? processImports(ts, source, checker) : new Set()
  const emit = (id, text, node) => report(id, file, text, filePosition(source, node))

  if (inApi || inWeb) lintComments(ts, source, report)
  lintImportAliases(ts, source, checker, emit)
  visit(ts, source, node => {
    if (node.kind === ts.SyntaxKind.AnyKeyword && !ts.isSourceFile(node)) {
      emit('G2', 'any explícito', node)
    }
    if (checksEnv && environmentReader(ts, node, checker, inApi, aliases)) {
      emit('G5', 'variáveis de ambiente só podem ser lidas na camada config', node)
    }
    if (inWeb && !inside(paths.webConfig, file) && loopbackLiteral(ts, node)) {
      emit('G12', 'URL absoluta de loopback pertence à configuração do front', node)
    }

    const specifierNode = moduleSpecifier(ts, node, checker)
    if (!specifierNode) return
    const specifier = textValue(ts, specifierNode, checker)
    if (!specifier) return
    const target = resolveImport(ts, specifier, file, options, cache)
    for (const name of optional) {
      if (fromPackage(specifier, target, name)) optional.delete(name)
    }
    if (graph.has(file) && graph.has(target)) graph.get(file).add(target)

    if (inHttp && (fromPackage(specifier, target, '@prisma/client') || inside(paths.repositories, target))) {
      emit('G4', 'camada HTTP depende de persistência (' + specifier + ')', node)
    }
    if (inService && (fromPackage(specifier, target, 'express') || fromPackage(specifier, target, 'multer')
      || inside(paths.http, target))) {
      emit('G6', 'serviço depende da camada HTTP (' + specifier + ')', node)
    }
    if (!inIntegration && fromPackage(specifier, target, 'openai')) {
      emit('G7', 'OpenAI só pode ser importado pela camada integrations', node)
    }
    if (inside(paths.web, file) && inside(paths.api, target)) {
      emit('G8', 'front depende de arquivo da API (' + specifier + ')', node)
    }
    if (inDomain && !inside(paths.domain, target)) {
      emit('G11', 'o domínio só pode importar outros módulos de domínio (' + specifier + ')', node)
    }
  })
}

function reportCycles(graph, report) {
  const metadata = new Map()
  const stack = []
  let index = 0
  function connect(file) {
    const current = { index, low: index++, onStack: true }
    metadata.set(file, current)
    stack.push(file)
    for (const neighbor of graph.get(file)) {
      if (!metadata.has(neighbor)) {
        connect(neighbor)
        current.low = Math.min(current.low, metadata.get(neighbor).low)
      } else if (metadata.get(neighbor).onStack) {
        current.low = Math.min(current.low, metadata.get(neighbor).index)
      }
    }
    if (current.low !== current.index) return
    const component = []
    let member
    do {
      member = stack.pop()
      metadata.get(member).onStack = false
      component.push(member)
    } while (member !== file)
    if (component.length > 1 || graph.get(file).has(file)) {
      for (const member of component) {
        report('G9', member, 'participa de ciclo de dependências entre módulos')
      }
    }
  }
  for (const file of graph.keys()) if (!metadata.has(file)) connect(file)
}

// Reconheça apenas posições de comando, sem executar ou expandir o shell.
// Em "vite build", por exemplo, "build" é argumento e não um executável.
function scriptCommands(scripts) {
  const commands = new Set()
  for (const script of Object.values(scripts)) {
    const segments = script.match(/(?:[^;&|\n"']|"[^"]*"|'[^']*')+/g) ?? []
    for (const segment of segments) {
      const words = segment.match(/(?:[^\s"']+|"[^"]*"|'[^']*')+/g) ?? []
      while (/^[a-zA-Z_]\w*=/.test(words[0])) words.shift()
      if (words[0] === 'npx' || (words[0] === 'npm' && words[1] === 'exec')) {
        words.splice(0, words[0] === 'npx' ? 1 : 2)
        while (words[0]?.startsWith('-')) {
          const flag = words.shift()
          if (flag === '--') break
          if (flag === '-p' || flag === '--package') words.shift()
        }
      }
      if (!words.length) continue
      const command = words[0].replace(/^["']|["']$/g, '').split('/').at(-1)
      commands.add(command.split('@')[0])
    }
  }
  return commands
}

export function inspectProject(ts, root, workspace, report) {
  const directory = join(root, workspace)
  const configPath = join(directory, 'tsconfig.json')
  const config = ts.readConfigFile(configPath, ts.sys.readFile)
  if (config.error) emitCompiler(ts, [config.error], configPath, report)
  const parsed = ts.parseJsonConfigFileContent(config.config ?? {}, ts.sys, directory, undefined, configPath)
  emitCompiler(ts, parsed.errors, configPath, report)
  const options = {
    ...parsed.options,
    noEmit: true,
    skipLibCheck: false,
    // Um arquivo sem imports também precisa acusar variáveis locais sem uso.
    moduleDetection: ts.ModuleDetectionKind.Force,
    allowJs: true,
    checkJs: true,
    noUnusedLocals: true,
    noUnusedParameters: true,
  }
  const files = projectFiles(ts, directory)
  const program = ts.createProgram([...new Set([...parsed.fileNames, ...files])], options)
  // Inclui as declarações locais (.d.ts), sem auditar os pacotes instalados.
  emitCompiler(ts, program.getOptionsDiagnostics(), configPath, report)
  emitCompiler(ts, program.getGlobalDiagnostics(), configPath, report)
  for (const file of program.getRootFileNames()) {
    const source = program.getSourceFile(file)
    if (!source) continue
    emitCompiler(ts, program.getSyntacticDiagnostics(source), configPath, report)
    emitCompiler(ts, program.getSemanticDiagnostics(source), configPath, report)
  }

  const api = join(root, 'api')
  const web = join(root, 'web')
  const apiSource = join(api, 'src')
  const webSource = join(web, 'src')
  const paths = {
    api, web, apiSource, webSource,
    http: join(apiSource, 'http'),
    services: join(apiSource, 'services'),
    domain: join(apiSource, 'domain'),
    repositories: join(apiSource, 'repositories'),
    integrations: join(apiSource, 'integrations'),
    apiConfig: join(apiSource, 'config'),
    webConfig: join(webSource, 'config'),
  }
  // Knip não inclui optionalDependencies no relatório de dependências ociosas.
  const manifest = join(directory, 'package.json')
  const pkg = ts.readConfigFile(manifest, ts.sys.readFile).config ?? {}
  const optional = new Set(Object.keys(pkg.optionalDependencies ?? {}))
  const graph = new Map(files.filter(file => inside(join(directory, 'src'), file)).map(file => [file, new Set()]))
  const checker = program.getTypeChecker()
  const cache = ts.createModuleResolutionCache(directory, f => f, options)
  for (const file of files) {
    const source = program.getSourceFile(file)
    if (source) analyzeSource(ts, source, paths, checker, options, cache, graph, optional, report)
  }
  reportCycles(graph, report)
  const commands = scriptCommands(pkg.scripts ?? {})
  for (const name of optional) {
    const metadata = ts.readConfigFile(join(directory, 'node_modules', name, 'package.json'), ts.sys.readFile).config
    const binaries = typeof metadata?.bin === 'object' && metadata.bin ? Object.keys(metadata.bin) : [name.split('/').at(-1)]
    if (!binaries.some(bin => commands.has(bin))) report('G10', manifest, 'dependência opcional sem uso: ' + name)
  }
}
