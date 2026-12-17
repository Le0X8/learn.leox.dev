import { int, type Difficulty } from '#lib/trainer/exercise.js';
import type { QuestionSource } from '#lib/trainer/quiz.js';

/** Caches, cookies and authorization. */
export const state: Record<Difficulty, readonly QuestionSource[]> = {
	easy: [
		{
			text: 'What is a cookie?',
			answer: 'A short text that the browser sends back to the server',
			wrong: [
				'A program that the server runs on the computer of the user',
				'A copy of a page that the browser stores for later visits',
				'A password that the user has to enter on every page'
			],
			why: 'The server usually only puts an ID into it and stores everything else in its own database.'
		},
		{
			text: 'What is a web cache (proxy server) for?',
			correct: ['Pages load faster', 'Less traffic leaves the network'],
			wrong: ['Pages are always up to date', 'Requests no longer need HTTP'],
			why: 'It keeps copies of objects and answers requests for them itself. Copies can be out of date, which is why they have to be checked.'
		},
		{
			text: 'What does a proxy do if it doesn’t have the requested object?',
			answer: 'It asks the original server for it',
			wrong: [
				'It answers with the status code 404',
				'It tells the browser to try again later',
				'It returns the most similar object'
			],
			why: 'So it is a server for the browser and a client for the original server (origin server). It usually keeps a copy.'
		}
	],
	medium: [
		{
			text: 'What does a browser send with a conditional GET (bedingter Abruf)?',
			answer: 'The date of its own copy',
			wrong: [
				'The date when it needs the object',
				'The largest size that it accepts',
				'The number of copies in all caches'
			],
			why: 'The header field is `If-Modified-Since`. The server only sends the object if there is a newer version.'
		},
		{
			text: 'A conditional GET is answered with 304. What is in the body?',
			answer: 'Nothing, as the copy is still up to date',
			wrong: [
				'The complete object, in its newest version',
				'Only the parts that have changed',
				'The address where the object is now'
			],
			why: '304 means Not Modified. One round trip is still necessary, but the object isn’t sent again.'
		},
		{
			text: 'Which parts belong to the use of cookies?',
			correct: [
				'A `Set-Cookie` line in a response',
				'A `Cookie` line in later requests',
				'A database on the server'
			],
			wrong: ['A connection that always stays open', 'A fixed IP address of the user'],
			why: 'The browser also has a file with its cookies. Together, they add a state to the stateless HTTP.'
		}
	],
	hard: [
		{
			text: 'A page needs a user name and a password, checked by HTTP itself. Why does the browser send them with every request?',
			answer: 'The server forgets every request',
			wrong: [
				'The password changes after every request',
				'The connection is encrypted again each time',
				'Other users could otherwise see the page'
			],
			why: 'HTTP is stateless (zustandslos). The browser stores them and adds them automatically, so the connection should be encrypted.'
		},
		{
			text: 'Why can an advertising company recognize a person on many different websites?',
			answer: 'All of these sites load something from its server, which sets a cookie',
			wrong: [
				'Every site can read the cookies of all the others in the browser',
				'The company gets a copy of every request from the Internet provider',
				'All sites have to use the same database for their cookies'
			],
			why: 'Browsers only send a cookie to the server that it came from. With embedded images or scripts, this is the server of the company each time (third-party cookie).'
		},
		(rng) => {
			const hits = int(rng, 2, 8) * 10;
			const near = int(rng, 1, 3) * 10;
			const far = near + int(rng, 10, 30) * 10;
			const average = (hits * near + (100 - hits) * far) / 100;
			return {
				text: `A proxy answers ${hits}% of all requests itself within ${near} ms. The others take ${far} ms in total. How long does a request take on average?`,
				answer: `${average} ms`,
				wrong: [`${average + near} ms`, `${near + far} ms`, `${average + far} ms`],
				why: `${hits}% · ${near} ms + ${100 - hits}% · ${far} ms = ${average} ms.`
			};
		},
		{
			text: 'Which statements about cookies are true?',
			correct: [
				'A shop can assign a shopping cart to a user with them',
				'Whoever steals a login cookie can often act as the user',
				'They can be used to create profiles of users'
			],
			wrong: ['They can read files on the computer', 'They are necessary for every HTTP request'],
			why: 'A cookie is only data. What it is used for depends on the server and those who get its data.'
		}
	]
};
