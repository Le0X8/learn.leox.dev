import { expect, it } from 'vitest';
import { highlight } from './highlight';

/** Only the colored parts. */
const colored = (code: string) =>
	highlight(code)
		.filter(({ type }) => type !== 'plain')
		.map(({ type, text }) => `${type} ${text}`);

it('colors C', () => {
	expect(colored('uint16_t n = htons(0x2A); // "no string"')).toEqual([
		'type uint16_t',
		'keyword =',
		'function htons',
		'constant 0x2A',
		'comment // "no string"'
	]);
	expect(colored('if (p == NULL) printf("%d\\"", sizeof(int));')).toEqual([
		'keyword if',
		'keyword ==',
		'constant NULL',
		'function printf',
		'string "%d\\""',
		'keyword sizeof',
		'type int'
	]);
});

it('colors HTTP messages', () => {
	expect(colored('GET /a.html HTTP/1.1\nHost: example.org')).toEqual([
		'keyword GET',
		'string /a.html',
		'type HTTP/1.1',
		'type Host',
		'string example.org'
	]);
	expect(colored('HTTP/1.1 404 Not Found\nContent-Length: 5')).toEqual([
		'type HTTP/1.1',
		'constant 404 Not Found',
		'type Content-Length',
		'string 5'
	]);
});

it('never changes the text, and leaves other text plain', () => {
	const code = 'struct a {\n    char b[4];\n};\n';
	expect(
		highlight(code)
			.map(({ text }) => text)
			.join('')
	).toBe(code);
	expect(colored('inside 10.1.2.3:99')).toEqual([]);
});

it('colors VHDL', () => {
	expect(colored("y <= '1' after 4 ns; -- slow")).toEqual([
		'keyword <=',
		"string '1'",
		'keyword after',
		'constant 4 ns',
		'comment -- slow'
	]);
	expect(colored('signal n : std_logic;')).toEqual(['keyword signal', 'type std_logic']);
});
