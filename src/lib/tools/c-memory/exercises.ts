import { int, pick, shuffle, type TrainerDefinition } from '#lib/trainer/exercise.js';
import { quizGenerators } from '#lib/trainer/quiz.js';

type Kind = 'pointers' | 'arrays' | 'messages';

const hex = (value: number) => `0x${value.toString(16).padStart(2, '0')}`;

/** Different bytes that can't be mistaken for an index. */
const randomBytes = <T extends number>(rng: () => number, count: T) =>
	shuffle(
		rng,
		Array.from({ length: 90 }, (_, index) => index + 20)
	).slice(0, count);

export const cMemoryQuiz: TrainerDefinition<Kind, never> = {
	slug: 'c-memory',
	kinds: {
		pointers: 'Parameters and pointers',
		arrays: 'Arrays and sizeof',
		messages: 'Headers in buffers'
	},
	difficulties: {
		easy: 'Terms and short programs',
		medium: 'Read code and calculate',
		hard: 'Pitfalls'
	},
	targetSeconds: { pointers: 30, arrays: 30, messages: 35 },
	generators: quizGenerators<Kind>({
		pointers: {
			easy: [
				(rng) => {
					const lives = int(rng, 11, 60);
					const bonus = int(rng, 2, 9);
					return {
						text: 'What does this program print?',
						code: `void add_bonus(int lives) {
    lives += ${bonus};
}

int main(void) {
    int lives = ${lives};
    add_bonus(lives);
    printf("%d", lives);
}`,
						answer: String(lives),
						wrong: [String(lives + bonus), String(bonus), 'It does not compile'],
						why: 'C passes arguments by value: the function changes its own copy, which disappears when it returns. The equal name makes no difference.'
					};
				},
				(rng) => {
					const price = int(rng, 10, 40) * 2;
					return {
						text: 'What does this program print?',
						code: `void halve(int *price) {
    *price = *price / 2;
}

int main(void) {
    int price = ${price};
    halve(&price);
    printf("%d", price);
}`,
						answer: String(price / 2),
						wrong: [String(price), 'The address of `price`', 'It does not compile'],
						why: 'The function gets the address of the variable and uses `*` to change what is stored there.'
					};
				},
				{
					text: 'After `int *p = &speed;`, which of these expressions yield the value of `speed`?',
					correct: ['`speed`', '`*p`', '`*&speed`'],
					wrong: ['`p`', '`&p`'],
					why: '`&` yields the address of a variable, which `p` stores, and `*` follows an address to the value there. `&p` is the address of the pointer itself.'
				},
				{
					text: 'A function should change a `double` of its caller. Which parameter does it need?',
					answer: '`double *value`',
					wrong: ['`double value`', '`double &value`', '`const double value`'],
					why: 'It needs the address. References such as `double &value` exist in C++, but not in C.'
				}
			],
			medium: [
				(rng) => {
					const [a, b] = randomBytes(rng, 2);
					return {
						text: 'What does this program print?',
						code: `void swap(int a, int b) {
    int old = a;
    a = b;
    b = old;
}

int main(void) {
    int left = ${a}, right = ${b};
    swap(left, right);
    printf("%d %d", left, right);
}`,
						answer: `\`${a} ${b}\``,
						wrong: [`\`${b} ${a}\``, `\`${a} ${a}\``, `\`${b} ${b}\``],
						why: 'Only the copies are swapped. The function would have to take two pointers.'
					};
				},
				(rng) => {
					const [a, b] = randomBytes(rng, 2);
					return {
						text: 'What does this program print?',
						code: `int a = ${a}, b = ${b};
int *p = &a;
int *q = p;
p = &b;
*q = 0;
printf("%d %d", a, b);`,
						answer: `\`0 ${b}\``,
						wrong: [`\`${a} 0\``, `\`0 0\``, `\`${a} ${b}\``],
						why: '`q` got a copy of the address of `a`. Pointing `p` somewhere else does not affect `q`.'
					};
				},
				{
					text: 'Which calls set `count` to 0?',
					code: `void reset(int *counter) {
    *counter = 0;
}

int count = 12;
int *p = &count;`,
					correct: ['`reset(&count);`', '`reset(p);`'],
					wrong: ['`reset(count);`', '`reset(*p);`', '`reset(&p);`'],
					why: 'The function needs the address of `count`, which is also stored in `p`. `*p` is the number itself, and `&p` is the address of the pointer.'
				}
			],
			hard: [
				{
					text: 'This function should lower a counter by one. What does it actually do?',
					code: `void use_ticket(int *tickets) {
    *tickets--;
}`,
					answer: 'It moves its own pointer and changes no counter',
					wrong: [
						'It lowers the counter by one, as intended',
						'It lowers the counter by the size of an `int`',
						'It lowers the copy of the counter that the caller passed'
					],
					why: 'The postfix `--` binds more tightly than `*`, so the pointer is decremented. `(*tickets)--` is correct.'
				},
				{
					text: 'Which of these pointers may a function return so that the caller can use them?',
					correct: [
						'One from `malloc`',
						'One that it got as a parameter',
						'One to a `static` variable'
					],
					wrong: ['One to a local `int`', 'One to the first element of a local array'],
					why: 'Ordinary local variables disappear when the function returns, and a pointer to them is left dangling.'
				},
				(rng) => {
					const start = int(rng, 30, 70);
					return {
						text: 'What does this program print?',
						code: `void update(int *p) {
    *p += 1;
    p = malloc(sizeof(int));
    *p = 0;
}

int main(void) {
    int n = ${start};
    update(&n);
    printf("%d", n);
}`,
						answer: String(start + 1),
						wrong: ['0', String(start), 'An address'],
						why: 'The first line changes `n`. Then the local copy of the pointer gets a new target, which `main` never sees (and the memory leaks).'
					};
				}
			]
		},
		arrays: {
			easy: [
				(rng) => {
					const length = int(rng, 5, 15) * 4;
					return {
						text: 'What is `sizeof(name)`?',
						code: `char name[${length}] = "Ada";`,
						answer: String(length),
						wrong: ['3', '4', '8'],
						why: '`sizeof` gives the size of the whole array, no matter how much of it is used.'
					};
				},
				{
					text: 'Which statements about the array `int values[5]` are true?',
					correct: [
						'Its elements are directly next to each other',
						'Its first element is `values[0]`'
					],
					wrong: [
						'Its last element is `values[5]`',
						'Its length is stored next to its elements',
						'C reports an error if an index is too large'
					],
					why: 'The indices go from 0 to 4. C neither stores the length nor checks the index, so the program has to keep track of both.'
				},
				{
					text: 'What is passed if a function is called with an array?',
					answer: 'The address of its first element',
					wrong: [
						'A copy of all elements',
						'The number of its elements',
						'The value of its first element'
					],
					why: 'The array decays (zerfällt) to a pointer. The function can therefore change the original elements.'
				}
			],
			medium: [
				(rng) => {
					const count = int(rng, 9, 14);
					return {
						text: 'An `int` has 4 bytes, and the system has 64 bits. What does this program print?',
						code: `void report(int values[]) {
    printf("%zu", sizeof(values));
}

int main(void) {
    int values[${count}];
    printf("%zu ", sizeof(values));
    report(values);
}`,
						answer: `\`${count * 4} 8\``,
						wrong: [`\`${count * 4} ${count * 4}\``, `\`${count} 8\``, `\`${count} ${count}\``],
						why: 'In `main`, it is an array. As a parameter, `int values[]` is just another way to write `int *values`, and a pointer has 8 bytes.'
					};
				},
				(rng) => {
					const values = randomBytes(rng, 5);
					const start = int(rng, 1, 2);
					const step = int(rng, 1, 2);
					return {
						text: `What is the value of \`*(p + ${step})\`?`,
						code: `int data[] = { ${values.join(', ')} };\nint *p = data + ${start};`,
						answer: String(values[start + step]),
						wrong: [
							values[start],
							...values.filter((_, index) => index !== start && index !== start + step)
						]
							.slice(0, 3)
							.map(String),
						why: `\`p\` points to element ${start}. \`*(p + ${step})\` is the same as \`p[${step}]\`, which is \`data[${start + step}]\`.`
					};
				},
				{
					text: 'A function has the parameter `int values[]`. Which statements are true?',
					correct: [
						'`values` is actually a pointer',
						'Changes of `values[0]` affect the caller’s array',
						'The function can’t find out the number of elements by itself'
					],
					wrong: [
						'`sizeof(values)` is the size of the caller’s array',
						'All elements are copied for the call'
					],
					why: 'Only the address of the first element is passed. This is why functions such as `send` take a length as well.'
				}
			],
			hard: [
				(rng) => {
					const { type, size } = pick(rng, [
						{ type: 'uint16_t', size: 2 },
						{ type: 'uint32_t', size: 4 },
						{ type: 'uint64_t', size: 8 }
					]);
					const start = int(rng, 10, 99) * 16;
					const step = int(rng, 3, 6);
					return {
						text: `\`p\` contains the address ${start} and has the type \`${type} *\`. Which address is \`p + ${step}\`?`,
						answer: String(start + step * size),
						wrong: [
							String(start + step),
							String(start + step * size * 8),
							String(start + step * 3)
						],
						why: `Pointer arithmetic counts elements, not bytes: ${start} + ${step} · ${size} = ${start + step * size}.`
					};
				},
				{
					text: 'What does `strlen(word)` yield, and what does `sizeof(word)`?',
					code: 'char word[] = "router";',
					answer: '6 and 7',
					wrong: ['7 and 7', '6 and 8', '6 and 6'],
					why: 'The array also holds the terminating zero byte, which `strlen` does not count.'
				},
				{
					text: 'Which of these expressions yield the third element?',
					code: `int grades[10];
int *p = grades;`,
					correct: ['`grades[2]`', '`*(grades + 2)`', '`p[2]`'],
					wrong: ['`*p + 2`', '`grades + 2`'],
					why: '`*p + 2` adds 2 to the first element, and `grades + 2` is only the address of the third one.'
				}
			]
		},
		messages: {
			easy: [
				{
					text: '`h` is a pointer to a struct. How do you read its field `kind`?',
					answer: '`h->kind`',
					wrong: ['`h.kind`', '`*h.kind`', '`&h->kind`'],
					why: '`h->kind` is short for `(*h).kind`. The dot alone needs a struct, not a pointer.'
				},
				{
					text: 'How many bytes does this line copy from the buffer?',
					code: 'struct header *h = (struct header *) buffer;',
					answer: 'None',
					wrong: ['`sizeof(struct header)`', '`sizeof(buffer)`', 'Exactly one'],
					why: 'Only the address is stored in `h`. The cast makes the program interpret the same bytes as a struct.'
				},
				{
					text: 'Which statements about padding in a struct are true?',
					correct: [
						'The compiler inserts it on its own',
						'It moves fields to addresses that suit their type',
						'It can make a struct larger than all its fields together'
					],
					wrong: ['It always consists of zeros', 'It protects the fields from overflows'],
					why: 'Padding consists of unused bytes. They can contain anything, and they only help the processor to access the fields.'
				}
			],
			medium: [
				(rng) => {
					const bytes = randomBytes(rng, 8);
					const index = int(rng, 1, 3);
					return {
						text: `What is the value of \`data[${index}]\`?`,
						code: `struct header {
    uint8_t version;
    uint8_t kind;
    uint8_t size;
};

uint8_t packet[] = { ${bytes.join(', ')} };
uint8_t *data = packet + sizeof(struct header);`,
						answer: String(bytes[3 + index]),
						wrong: [String(bytes[index]), String(bytes[2 + index]), String(bytes[4 + index])],
						why: `The header has 3 bytes, so \`data[${index}]\` is \`packet[${3 + index}]\`.`
					};
				},
				(rng) => {
					const [first, second, third, fourth] = randomBytes(rng, 4);
					return {
						text: 'What is `h->port_count`?',
						code: `struct header {
    uint8_t rack;
    uint8_t slot;
    uint8_t port_count;
    uint8_t state;
};

uint8_t packet[] = { ${[first, second, third, fourth].join(', ')} };
struct header *h = (struct header *) packet;`,
						answer: String(third),
						wrong: [String(first), String(second), String(fourth)],
						why: 'The fields lie on the bytes of the buffer one after another. `port_count` has offset 2.'
					};
				},
				(rng) => {
					const size = int(rng, 3, 9) * 4;
					return {
						text: `A \`struct header\` is ${size} bytes long, and \`h\` points to the start of a packet with the type \`struct header *\`. Which expressions point to the first byte behind the header?`,
						correct: ['`h + 1`', `\`(char *) h + ${size}\``, '`(char *) h + sizeof(*h)`'],
						wrong: [`\`h + ${size}\``, '`(char *) h + 1`'],
						why: `Pointer arithmetic counts in elements, so \`h + 1\` skips ${size} bytes. With \`char *\`, it counts in bytes.`
					};
				}
			],
			hard: [
				(rng) => {
					const [low, high] = randomBytes(rng, 2);
					return {
						text: 'A little-endian PC runs this code. What is the value of `number`?',
						code: `uint8_t bytes[] = { ${hex(low)}, ${hex(high)} };
uint16_t number;
memcpy(&number, bytes, 2);`,
						answer: `\`0x${hex(high).slice(2)}${hex(low).slice(2)}\``,
						wrong: [
							`\`0x${hex(low).slice(2)}${hex(high).slice(2)}\``,
							`\`0x00${hex(low).slice(2)}\``,
							`\`${hex(low + high)}\``
						],
						why: 'Little-endian means that the least significant byte comes first in memory. `ntohs` would turn it around.'
					};
				},
				{
					text: 'On the line, `flags` is followed directly by `duration`. The struct is not packed. Where does `h->duration` read when `h` points to the start of the message?',
					code: `struct song {
    uint8_t flags;
    uint32_t duration;
};`,
					answer: 'From offset 4, which is too late',
					wrong: [
						'From offset 1, which is right',
						'From offset 2, which is too late',
						'From offset 0, which is too early'
					],
					why: 'A `uint32_t` is aligned to multiples of 4, so there are 3 bytes of padding. The value starts at offset 1 in the message, so it should be copied from there with `memcpy`.'
				},
				{
					text: 'Which statements about this line are true?',
					code: 'struct header *h = (struct header *) buffer;',
					correct: [
						'No bytes of the message are copied',
						'Changes of `h->size` also change `buffer`',
						'The fields may be wrong if the struct has padding'
					],
					wrong: [
						'The cast checks whether the message is long enough',
						'The cast converts numbers to the byte order of the host'
					],
					why: 'The cast only changes how the program sees the same bytes. Length and byte order have to be handled separately.'
				},
				(rng) => {
					const claimed = int(rng, 40, 200);
					const header = int(rng, 2, 4);
					const actual = int(rng, 3, 20);
					return {
						text: `A message has a ${header}-byte header, whose \`size\` field says that ${claimed} bytes of text follow. \`recvfrom\` returned ${header + actual}. What should the server do?`,
						answer: 'Discard the message',
						wrong: [
							`Read ${claimed} bytes of text`,
							`Wait for the remaining ${claimed - actual} bytes`,
							'Call `printf` with `%s`'
						],
						why: `Only ${actual} bytes of text arrived, so the field is wrong or manipulated. A datagram always arrives as a whole, so nothing else will follow.`
					};
				}
			]
		}
	})
};
