/** Small syntax highlighter for the code in exercises: C and HTTP messages. */

export type TokenType =
	'comment' | 'string' | 'constant' | 'keyword' | 'type' | 'function' | 'plain';

export interface Token {
	type: TokenType;
	text: string;
}

const keywords =
	'if|else|for|while|do|return|break|continue|switch|case|default|goto|sizeof|struct|typedef|enum|union|static|const|extern';
const types = 'void|char|short|int|long|float|double|signed|unsigned|bool|FILE|\\w+_t';

/** The first group that matches decides. */
const c = new RegExp(
	[
		String.raw`(?<comment>//.*|/\*[^]*?\*/)`,
		String.raw`(?<string>"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|(?<=#include\s*)<[^>]*>)`,
		String.raw`(?<constant>\b(?:0x[\da-fA-F]+|\d+(?:\.\d+)?|[A-Z][A-Z\d_]+|true|false)\b)`,
		String.raw`(?<type>\b(?:${types})\b)`,
		String.raw`(?<keyword>#\w+|\b(?:${keywords})\b|[-+*/%=<>!&|^~?]+)`,
		String.raw`(?<function>\b\w+(?=\s*\())`
	].join('|'),
	'g'
);

const http = new RegExp(
	[
		String.raw`(?<keyword>^(?:GET|HEAD|POST|PUT|PATCH|DELETE|OPTIONS)\b)`,
		String.raw`(?<type>HTTP/[\d.]+|^[A-Z][\w-]*(?=:))`,
		String.raw`(?<string>(?<=^[A-Z]+ )\S+|(?<=^[A-Z][\w-]*: ).+)`,
		String.raw`(?<constant>(?<=^HTTP/[\d.]+ )\d{3}.*)`
	].join('|'),
	'gm'
);

/** Other text, such as the entry of a table, stays plain. */
function grammarOf(code: string): RegExp | undefined {
	if (/^(?:[A-Z]+ \S+ )?HTTP\/\d/.test(code)) return http;
	return /[;{]/.test(code) ? c : undefined;
}

export function highlight(code: string): Token[] {
	const grammar = grammarOf(code);
	if (!grammar) return [{ type: 'plain', text: code }];
	const tokens: Token[] = [];
	let end = 0;
	for (const match of code.matchAll(grammar)) {
		if (match.index > end) tokens.push({ type: 'plain', text: code.slice(end, match.index) });
		const [type] = Object.entries(match.groups!).find(([, text]) => text !== undefined)!;
		tokens.push({ type: type as TokenType, text: match[0] });
		end = match.index + match[0].length;
	}
	if (end < code.length) tokens.push({ type: 'plain', text: code.slice(end) });
	return tokens;
}
