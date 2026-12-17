import type { TrainerDefinition } from '#lib/trainer/exercise.js';
import { quizGenerators } from '#lib/trainer/quiz.js';

type Kind = 'keys' | 'trust' | 'sessions';

export const encryptionQuiz: TrainerDefinition<Kind, never> = {
	slug: 'encryption-quiz',
	kinds: {
		keys: 'Which key does what',
		trust: 'Certificates and trust',
		sessions: 'Session keys'
	},
	difficulties: {
		easy: 'Terms and basic ideas',
		medium: 'Apply them to a situation',
		hard: 'Attacks and consequences'
	},
	targetSeconds: { keys: 25, trust: 25, sessions: 25 },
	generators: quizGenerators<Kind>({
		keys: {
			easy: [
				{
					text: 'Which key encrypts a message so that only Mira can read it?',
					answer: "Mira's public key",
					wrong: ["Mira's private key", "The sender's public key", "The sender's private key"],
					why: 'What a public key (öffentlicher Schlüssel) encrypts, only the matching private key can decrypt, and only Mira has that one.'
				},
				{
					text: 'Which key does Jonas use to create a digital signature?',
					answer: "Jonas's private key",
					wrong: ["Jonas's public key", "The receiver's public key", "The receiver's private key"],
					why: 'Only he can sign with his private key (privater Schlüssel), and everyone can verify the signature (Signatur) with his public key.'
				},
				{
					text: 'Lena prints her public key on a poster. What can strangers do with it?',
					correct: ['Encrypt messages to Lena', "Verify Lena's signatures"],
					wrong: [
						'Decrypt messages sent to Lena',
						"Sign messages in Lena's name",
						"Calculate Lena's private key"
					],
					why: 'A public key only encrypts and verifies. Decrypting and signing need the private key, which cannot feasibly be calculated from the public one.'
				},
				{
					text: 'What is the main problem of purely symmetric encryption between two strangers?',
					answer: 'They first have to exchange a key secretly',
					wrong: [
						'It is much slower than asymmetric encryption',
						'Both of them need a certificate',
						'Each message may only be as long as the key'
					],
					why: 'Symmetric encryption (symmetrische Verschlüsselung) uses the same key on both sides, so it has to get there without anybody else learning it.'
				}
			],
			medium: [
				{
					text: "A weather station has no key pair, but the operator's genuine public key was installed in the factory. What does it gain by encrypting its reports with that key?",
					answer: 'Only the operator can read the reports',
					wrong: [
						'The operator can be sure which station sent them',
						'Nobody can notice that reports are being sent',
						'The station can prove later that it sent them'
					],
					why: 'Confidentiality (Vertraulichkeit) only needs a key pair on the receiving side. Proving who sent something would need a secret of the sender.'
				},
				{
					text: 'Jonas signs a message and sends it without encryption. What is true?',
					correct: [
						'Anyone on the way can read the message',
						'The receiver notices if the message was changed',
						'The receiver can show others that Jonas signed it'
					],
					wrong: [
						'Only the receiver can check the signature',
						'Nobody can tell who signed the message'
					],
					why: 'A signature provides authenticity and integrity, but no confidentiality (Vertraulichkeit). Anyone with the public key can check it.'
				},
				{
					text: 'Why is usually only the hash of a long document signed?',
					answer: 'Asymmetric operations are slow, and a hash is short',
					wrong: [
						'The hash keeps the content of the document secret',
						'The receiver can restore the document from the hash',
						'Only the owner of the private key can calculate the hash'
					],
					why: 'Everyone can calculate the hash of the document and compare it with the signed one, so signing the short hash is enough.'
				},
				{
					text: 'Which properties must a hash function have to be useful for signatures?',
					correct: [
						'It is infeasible to find two inputs with the same hash',
						'A small change of the input leads to a completely different hash',
						'Everyone gets the same hash for the same input'
					],
					wrong: [
						'The input can be restored from the hash with the private key',
						'Longer documents lead to longer hashes'
					],
					why: 'The hash stands for the document, so nobody may find another one that fits. Hashes have a fixed length, and nobody can turn them back.'
				}
			],
			hard: [
				{
					text: 'Mira wants to keep a message to Paul secret and also prove that she wrote it. Which keys does she use?',
					answer: "Her private key to sign, Paul's public key to encrypt",
					wrong: [
						"Her public key to sign, Paul's private key to encrypt",
						"Paul's public key to sign, her private key to encrypt",
						'Her private key to sign, her public key to encrypt'
					],
					why: "Signing needs the sender's secret, encrypting the receiver's public key. She can't even know Paul's private key."
				},
				{
					text: "A vote is either `yes` or `no` and is encrypted with Lena's public key, without any random padding. What can an eavesdropper do?",
					answer: 'Encrypt both words and compare the results',
					wrong: [
						"Decrypt the vote with Lena's public key",
						"Calculate Lena's private key from the vote",
						'Nothing, because only Lena can decrypt the vote'
					],
					why: 'Without randomness, the same text always gives the same ciphertext, and everyone has the public key. Random padding prevents this.'
				},
				{
					text: 'Paul decrypts an unsigned message with his private key. It ends with “Regards, Mira”. What can he conclude?',
					correct: ['Someone used his public key', 'The name at the end proves nothing'],
					wrong: [
						'Mira used her private key',
						'Nobody but Mira knows the content',
						'The message was not changed on the way'
					],
					why: 'Anyone can encrypt with a public key and write any name below. An attacker could also have replaced the whole message with another one.'
				},
				{
					text: 'What does a nonce add to an authentication protocol?',
					answer: 'Recorded messages cannot be replayed',
					wrong: [
						'Weak private keys become secure',
						'The messages are encrypted',
						'Certificates never expire'
					],
					why: 'A nonce is used only once. An answer that contains it must be fresh, which stops replay attacks (Wiederholungsangriffe).'
				}
			]
		},
		trust: {
			easy: [
				{
					text: 'What does a certificate (Zertifikat) contain?',
					correct: [
						'The public key of its owner',
						'The name of its owner',
						'A signature of its issuer'
					],
					wrong: ['The private key of its owner', 'The session key of the connection'],
					why: 'It binds a public key to an identity, and the issuer confirms that with a signature. A private key is never given to anyone.'
				},
				{
					text: 'Who signs the certificate of a typical public web server?',
					answer: 'A certification authority',
					wrong: ["The visitor's browser", 'The DNS root server', 'The hosting company'],
					why: 'The certification authority (Zertifizierungsstelle, CA) checks the identity and signs the certificate. Browsers trust a list of CAs.'
				},
				{
					text: "What do you need to verify a CA's signature on a certificate?",
					answer: "The CA's public key",
					wrong: [
						"The CA's private key",
						"The server's private key",
						'A secret shared with the CA'
					],
					why: 'Signatures are verified with the public key of the signer. Browsers and operating systems come with those of the CAs.'
				},
				{
					text: 'Which attack is possible if you use a public key without checking whose it is?',
					answer: 'Man in the middle',
					wrong: ['Denial of service', 'Buffer overflow', 'Port scanning'],
					why: 'A man in the middle (Mittelsmann) passes off their own key as the real one, reads everything and forwards it.'
				}
			],
			medium: [
				{
					text: 'Yusuf wants to send test results to a clinic. A forum post by an unknown user contains “the public key of the clinic”. What is the risk of using it?',
					answer: 'The key may belong to an attacker, who could read the results',
					wrong: [
						'Everyone who has seen the post could read the results',
						'The clinic could not decrypt them unless Yusuf has a key pair',
						'There is no risk, because public keys are meant to be public'
					],
					why: 'Public keys need no secrecy, but they need authenticity (Authentizität): Yusuf must know whose key it is.'
				},
				{
					text: 'How can Yusuf get a trustworthy key of a company he has never dealt with?',
					answer: 'Check a certificate from a CA he already trusts',
					wrong: [
						'Download the key twice and compare both copies',
						'Ask for the key by email and use the one in the reply',
						'Encrypt the downloaded key with his own public key'
					],
					why: 'An attacker can manipulate both downloads and emails. The signature of a trusted third party links the key to the company.'
				},
				{
					text: "An attacker copies a shop's certificate and shows it to visitors. Why doesn't that help?",
					answer: 'The attacker lacks the matching private key',
					wrong: [
						'A certificate cannot be copied',
						'Only the shop can decrypt the certificate',
						'The CA is informed about every copy'
					],
					why: 'Certificates are public. The server has to prove that it has the private key, for example by signing part of the handshake.'
				},
				{
					text: 'Apart from the signature, what does a browser check in a certificate?',
					correct: [
						'Whether it was issued for this domain',
						'Whether today is within its validity period',
						'Whether the server owns the matching private key'
					],
					wrong: [
						'Whether the website contains false information',
						'Whether the server has the same IP address as before'
					],
					why: 'The server proves in the handshake that it has the private key. A certificate says nothing about how honest a website is.'
				}
			],
			hard: [
				{
					text: 'Attackers take over a CA that all browsers trust. Without further safeguards, which websites can they impersonate?',
					answer: 'Any website, including customers of other CAs',
					wrong: [
						'Only websites that are customers of this CA',
						'Only websites that have no certificate yet',
						"None, because they lack the websites' private keys"
					],
					why: 'Browsers accept any name signed by any trusted CA. The attackers simply certify their own key for the name.'
				},
				{
					text: "A server's private key was stolen. Its certificate is valid for another year. What should the operator do?",
					correct: [
						'Create a new key pair',
						'Have the old certificate revoked',
						'Get a certificate for the new public key'
					],
					wrong: [
						'Get another certificate for the old public key',
						'Publish the private key, so that it becomes worthless'
					],
					why: 'The certificate is tied to the stolen key, so both have to be replaced. Revoking (Widerruf) warns browsers about the old one.'
				},
				{
					text: "A server's certificate was signed by an intermediate CA that the browser doesn't know. When does the browser accept it?",
					answer: 'If a chain of valid signatures leads to a root CA it trusts',
					wrong: [
						'If the server also signed the certificate of the intermediate CA',
						'Only after the root CA has confirmed it online',
						'Never, because every CA has to be installed in the browser'
					],
					why: 'The server sends the intermediate certificate along. Each certificate in the chain (Zertifikatskette) vouches for the next one.'
				},
				{
					text: 'Two friends compare the fingerprint of a key on the phone. Why does that protect them?',
					answer: 'A swapped key would have a different fingerprint',
					wrong: [
						'The fingerprint is encrypted with the key',
						'The fingerprint contains the private key',
						'The phone company signs the fingerprint'
					],
					why: 'The fingerprint is a hash of the public key. The phone call is a second channel, on which they recognize each other.'
				}
			]
		},
		sessions: {
			easy: [
				{
					text: 'Why does hybrid encryption encrypt the actual data symmetrically?',
					answer: 'Symmetric encryption is much faster',
					wrong: [
						'Symmetric keys need not be kept secret',
						'Symmetric encryption proves who the sender is',
						'Asymmetric ciphertext cannot be sent over a network'
					],
					why: 'Hybrid encryption (hybride Verschlüsselung) uses the slow asymmetric method only for the short session key.'
				},
				{
					text: 'How does the session key get to the receiver in hybrid encryption?',
					answer: "Encrypted with the receiver's public key",
					wrong: [
						"Encrypted with the sender's private key",
						'In plain text in front of the message',
						"Inside the receiver's certificate"
					],
					why: "Then only the receiver can unpack it. Anyone could undo the sender's private key with the public one."
				},
				{
					text: 'What does the receiver of a hybrid encrypted file do first?',
					answer: 'Decrypt the session key with their private key',
					wrong: [
						'Decrypt the file with their private key',
						"Decrypt the file with the sender's public key",
						'Request the session key from the CA'
					],
					why: 'The file itself is encrypted with the session key (Sitzungsschlüssel), so that one has to be unpacked first.'
				},
				{
					text: 'Which statements about session keys (Sitzungsschlüssel) are true?',
					correct: [
						'They are random',
						'They are used for symmetric encryption',
						'A new session gets a new one'
					],
					wrong: ['They are part of the certificate', 'A certification authority chooses them'],
					why: 'If one of them leaks, only a single session is affected. Both sides agree on it at the start, without any third party.'
				}
			],
			medium: [
				{
					text: 'A backup service encrypts every archive with a new AES key and stores that key next to it, encrypted with the RSA public key of the customer. What is enough to read one archive?',
					answer: "The customer's private key",
					wrong: [
						"The customer's public key",
						"The backup service's certificate",
						'The AES key of another archive'
					],
					why: 'The private key unpacks the AES key, which then decrypts the archive. Keys of other archives are independent.'
				},
				{
					text: 'Every session uses its own random key. One session key leaks, but nothing else. What can be read?',
					answer: 'Only the data of this session',
					wrong: [
						'All sessions with the same receiver',
						'This session and all later ones',
						'Nothing, as the private key is still secret'
					],
					why: 'A session key decrypts its session directly, without the private key. Independent keys limit the damage to that one.'
				},
				{
					text: 'Which statements about perfect forward secrecy are true?',
					correct: [
						'Recorded sessions stay secret even if a long-term key is stolen later',
						'Both sides have to delete their temporary values after the session'
					],
					wrong: [
						'Session keys are sent encrypted with the long-term key',
						'It also protects the sessions that take place after the theft',
						'It only works with symmetric long-term keys'
					],
					why: 'The session key comes from temporary Diffie-Hellman values that nobody can reconstruct. A thief can still impersonate the owner from now on.'
				},
				{
					text: 'Which method of agreeing on a session key provides forward secrecy?',
					answer: 'Diffie-Hellman with new, signed values each time',
					wrong: [
						"Encrypting it with the server's RSA key",
						'Deriving it from a shared password',
						"Deriving it from the server's certificate"
					],
					why: 'The temporary Diffie-Hellman values are deleted afterwards. With the others, whoever gets the long-lived secret can reconstruct old keys.'
				}
			],
			hard: [
				{
					text: "For years, someone has recorded all traffic to a photo service. Clients always sent a random session key, encrypted with the service's RSA key. Now the service's private key leaks. Which recordings can be read?",
					answer: 'All of them, including the oldest',
					wrong: [
						'Only those made after the leak',
						'Only the latest session',
						'None, because the session keys were random'
					],
					why: 'Each recording contains its encrypted session key, and the private key unpacks them all. This method has no forward secrecy.'
				},
				{
					text: 'A server only uses its private key to sign temporary Diffie-Hellman values. This key is stolen. What can the thief do?',
					correct: ['Pretend to be the server', 'Act as a man in the middle in new sessions'],
					wrong: [
						'Decrypt sessions recorded last year',
						'Calculate the private keys of the clients',
						'Decrypt new sessions by only listening'
					],
					why: 'The key only proves identity. Session keys never depend on it, so a thief has to take part actively.'
				},
				{
					text: 'Two devices use Diffie-Hellman without signing anything. What can go wrong?',
					answer: 'An active attacker can agree on a separate key with each of them',
					wrong: [
						'A passive eavesdropper can calculate the shared key',
						'The devices end up with two different keys without any attack',
						'The key can only be used to sign, but not to encrypt'
					],
					why: 'Diffie-Hellman protects against eavesdropping, but does not show who you are talking to. That allows a man in the middle.'
				},
				{
					text: 'A stream cipher is used twice with the same key and the same nonce. What can an eavesdropper calculate?',
					answer: 'The XOR of both plaintexts',
					wrong: ['The key', 'The next nonce', 'Nothing, as long as the key is secret'],
					why: 'Both messages are combined with the same key stream by XOR. Combining the two ciphertexts cancels it out.'
				}
			]
		}
	})
};
