import type { TrainerDefinition } from '#lib/trainer/exercise.js';
import { classify, quizGenerators } from '#lib/trainer/quiz.js';

const biases = ['Overconfidence', 'Loss aversion', 'Herding', 'Representativeness'] as const;
const phases = ['Editing', 'Evaluation'] as const;

type Kind = 'efficiency' | 'biases' | 'prospect' | 'heuristics' | 'investors';

export const behavioralFinanceQuiz: TrainerDefinition<Kind, never> = {
	slug: 'behavioral-finance',
	kinds: {
		efficiency: 'Efficient markets',
		biases: 'Recognize the bias',
		prospect: 'Prospect theory',
		heuristics: 'Heuristics and fallacies',
		investors: 'Behavior of investors'
	},
	difficulties: {
		easy: 'Basic terms',
		medium: 'Applied to cases',
		hard: 'Details and consequences'
	},
	targetSeconds: { efficiency: 25, biases: 25, prospect: 25, heuristics: 30, investors: 25 },
	generators: quizGenerators<Kind>({
		efficiency: {
			easy: [
				{
					text: 'What does market efficiency mean?',
					answer: 'Prices contain the available information',
					wrong: [
						'All shares cost the same',
						'Trades are carried out within a second',
						'Every investor makes a profit'
					],
					why: 'So nobody can systematically earn more than the market with information that is already known.'
				},
				{
					text: 'How does behavioral finance see investors, compared to the traditional theory?',
					answer: 'They make systematic mistakes',
					wrong: [
						'They are perfectly rational',
						'They only care about dividends',
						'They all have the same wealth'
					],
					why: 'The homo oeconomicus of the traditional theory uses all information and maximizes utility. Real people use shortcuts.'
				},
				{
					text: 'Which belong to the traditional view of finance?',
					correct: ['Rational investors', 'Efficient markets', 'Expected utility'],
					wrong: ['Prospect theory', 'Herd behavior'],
					why: 'Prospect theory and herding are explanations of behavioral finance.'
				}
			],
			medium: [
				...classify(
					'Which form of efficiency is the weakest one that rules this out?',
					['Weak form', 'Semi-strong form', 'Strong form'],
					[
						{
							text: 'Earning extra returns with patterns in past prices.',
							answer: 'Weak form',
							why: 'Already the weak form contains all past prices, so chart analysis is useless.'
						},
						{
							text: 'Earning extra returns by reading annual reports.',
							answer: 'Semi-strong form',
							why: 'All public information is contained in the prices, so fundamental analysis doesn’t help.'
						},
						{
							text: 'Earning extra returns with knowledge from the board.',
							answer: 'Strong form',
							why: 'It even contains private information. In reality, insider trading is profitable, and forbidden.'
						}
					]
				),
				{
					text: 'A market is efficient in the semi-strong form. What is true?',
					correct: ['Prices react at once to public news', 'It is efficient in the weak form, too'],
					wrong: ['Insiders can’t earn anything extra', 'Prices never change'],
					why: 'The forms build on each other. News is unpredictable, so prices seem to move randomly.'
				}
			],
			hard: [
				{
					text: 'Why don’t professional traders always correct wrong prices at once?',
					correct: [
						'The mistake may get larger before it disappears',
						'Trading and borrowing shares cost money'
					],
					wrong: [
						'They aren’t allowed to trade against private investors',
						'Wrong prices are never noticed'
					],
					why: 'These are the limits of arbitrage. Money can run out before the price returns to its value.'
				},
				{
					text: 'Testing market efficiency also tests a model of expected returns. Why is that a problem?',
					answer: 'An extra return may only show that the model is wrong',
					wrong: [
						'Models only work for bonds',
						'Returns can’t be measured',
						'The test changes the prices'
					],
					why: 'This joint hypothesis problem means that efficiency can never be tested alone.'
				},
				{
					text: 'Shares rise more in some months on average, year after year. What is such a pattern called, and what does it speak against?',
					answer: 'An anomaly, against efficient markets',
					wrong: [
						'A trend, against risk aversion',
						'A premium, against diversification',
						'A cycle, against dividends'
					],
					why: 'Once such an anomaly is known, it often disappears, as investors trade on it.'
				}
			]
		},
		biases: {
			easy: [
				...classify('Which bias is it?', biases, [
					{
						text: 'Somebody trades every day, as they are sure to know better than the market.',
						answer: 'Overconfidence',
						why: 'Overconfidence (Selbstüberschätzung) leads to too much trading, and fees eat up the return.'
					},
					{
						text: 'Somebody buys a share because all colleagues have bought it.',
						answer: 'Herding',
						why: 'Herding (Herdenverhalten): others are assumed to know more.'
					},
					{
						text: 'A loss of €100 hurts more than a gain of €100 pleases.',
						answer: 'Loss aversion',
						why: 'Losses weigh about twice as much as gains (Verlustaversion).'
					},
					{
						text: 'A company with a famous product must be a good investment, somebody thinks.',
						answer: 'Representativeness',
						why: 'The company looks like a typical winner. Whether the price is already too high is ignored.'
					}
				]),
				{
					text: 'What are typical effects of overconfidence?',
					correct: [
						'Too much trading',
						'Too little diversification',
						'Forecasts that are too precise'
					],
					wrong: ['Savings accounts only', 'Selling winners too late'],
					why: 'Those who trust their own judgment too much take risks they don’t see.'
				}
			],
			medium: [
				...classify('Which bias is it?', biases, [
					{
						text: 'Somebody gives such narrow ranges for their forecasts that half of the results lie outside.',
						answer: 'Overconfidence',
						why: 'This form is called miscalibration.'
					},
					{
						text: 'Somebody keeps a falling share, as selling would make the loss final.',
						answer: 'Loss aversion',
						why: 'The purchase price is the reference point. This leads to the disposition effect.'
					},
					{
						text: 'After three good years, a fund manager is considered a genius.',
						answer: 'Representativeness',
						why: 'A small sample is seen as typical. Among thousands of managers, some have good series by chance.'
					},
					{
						text: 'In a panic, everybody sells because everybody sells.',
						answer: 'Herding',
						why: 'It can be rational for one person, but makes prices swing more.'
					}
				]),
				{
					text: 'Why can herding be reasonable for a fund manager?',
					correct: [
						'Failing together with others costs less reputation',
						'Others may have better information'
					],
					wrong: ['Herds always beat the market', 'The law demands it'],
					why: 'Being wrong alone is worse for a career than being wrong with everybody.'
				}
			],
			hard: [
				{
					text: 'Successes are explained with one’s own skill, failures with bad luck. What is this called?',
					answer: 'Self-attribution bias',
					wrong: ['Hindsight bias', 'Anchoring', 'Home bias'],
					why: 'This selbstwertdienliche Attribution makes people learn little from mistakes, and feeds overconfidence.'
				},
				{
					text: 'After a crash, many say that they saw it coming. Which bias is that?',
					answer: 'Hindsight bias',
					wrong: ['Self-attribution bias', 'Loss aversion', 'Status quo bias'],
					why: 'The Rückschaufehler makes the past look more predictable than it was.'
				},
				{
					text: 'Somebody only reads news that supports the purchase of their shares. Which ideas explain that?',
					correct: ['Cognitive dissonance', 'Confirmation bias'],
					wrong: ['Gambler’s fallacy', 'Certainty effect'],
					why: 'Contradictions between a decision and new facts are unpleasant, so people avoid them.'
				}
			]
		},
		prospect: {
			easy: [
				{
					text: 'What do people compare outcomes with in prospect theory?',
					answer: 'A reference point',
					wrong: ['Their total wealth', 'The market return', 'The expected value'],
					why: 'Gains and losses count, not the final wealth. The reference point is often the purchase price or the current wealth.'
				},
				{
					text: 'How does the value function of prospect theory look?',
					correct: ['Concave for gains', 'Convex for losses', 'Steeper for losses than for gains'],
					wrong: ['Linear everywhere', 'Steeper for gains than for losses'],
					why: 'So people avoid risk with gains, but seek it with losses, and a loss hurts more than an equal gain pleases.'
				},
				{
					text: 'In which order do the two phases of prospect theory come?',
					answer: 'Editing, then evaluation',
					wrong: [
						'Evaluation, then editing',
						'Both at the same time',
						'It depends on the size of the gain'
					],
					why: 'First, the alternatives are simplified (Editierungsphase), then valued (Bewertungsphase).'
				}
			],
			medium: [
				...classify('Which phase of prospect theory does it belong to?', phases, [
					{
						text: 'A chance of 49.7% is treated as 50%.',
						answer: 'Editing',
						why: 'That is simplification (Vereinfachung).'
					},
					{
						text: 'A result is seen as a loss compared to a reference point.',
						answer: 'Editing',
						why: 'That is coding (Kodierung).'
					},
					{
						text: 'Small probabilities get a weight that is too high.',
						answer: 'Evaluation',
						why: 'That is the weighting function.'
					},
					{
						text: 'Parts that both alternatives have in common are ignored.',
						answer: 'Editing',
						why: 'That is cancellation (Streichung).'
					},
					{
						text: 'The values of all outcomes are weighted and added up.',
						answer: 'Evaluation',
						why: 'The alternative with the highest total is chosen.'
					}
				]),
				{
					text: 'Which steps belong to the editing phase?',
					correct: ['Coding', 'Combination', 'Segregation', 'Cancellation'],
					wrong: ['Discounting', 'Weighting'],
					why: 'Together with simplification, they make the decision easier. Weighting belongs to the evaluation.'
				}
			],
			hard: [
				{
					text: 'Two chances of 15% to win €30 are treated as a single one of 30%. Which step is that?',
					answer: 'Combination',
					wrong: ['Segregation', 'Cancellation', 'Coding'],
					why: 'Equal outcomes are combined (Zusammenfassung).'
				},
				{
					text: 'A game pays €80 or €110. It is seen as a sure €80 and a chance for €30 more. Which step is that?',
					answer: 'Segregation',
					wrong: ['Combination', 'Cancellation', 'Simplification'],
					why: 'The part without risk is separated (Absonderung).'
				},
				{
					text: 'Going from 95% to 100% feels better than going from 60% to 65%. What is this called?',
					answer: 'Certainty effect',
					wrong: ['Isolation effect', 'Endowment effect', 'Disposition effect'],
					why: 'The Sicherheitseffekt contradicts the expected utility, for which both steps are worth the same.'
				},
				{
					text: 'Why do people buy both lottery tickets and insurance, by prospect theory?',
					correct: ['They give too much weight to small probabilities'],
					wrong: [
						'They are always risk-seeking',
						'They are always risk-averse',
						'They can’t see the difference between gains and losses'
					],
					why: 'Unlikely high gains and unlikely high losses both seem more likely than they are.'
				}
			]
		},
		heuristics: {
			easy: [
				{
					text: 'What is a heuristic?',
					answer: 'A simple rule of thumb for quick judgments',
					wrong: [
						'A complete calculation of all cases',
						'A law of the stock exchange',
						'A forecast by an expert'
					],
					why: 'Heuristics save time and often work, but they lead to systematic mistakes.'
				},
				{
					text: 'A coin shows tails five times. Somebody bets on heads, as it is “due”. What is this called?',
					answer: 'Gambler’s fallacy',
					wrong: ['Conjunction fallacy', 'Hindsight bias', 'Certainty effect'],
					why: 'The coin has no memory. Short series are wrongly expected to look like the long-term average.'
				},
				{
					text: 'What are typical mistakes of the representativeness heuristic?',
					correct: ['Ignoring base rates', 'Reading too much into small samples'],
					wrong: ['Overrating the first number seen', 'Avoiding every risk'],
					why: 'People judge by how well something fits a picture in their mind. Overrating a first number is anchoring.'
				}
			],
			medium: [
				{
					text: 'Tom wears glasses and loves chess. Is he more likely a professor of physics or a truck driver?',
					answer: 'A truck driver, as there are many more of them',
					wrong: [
						'A professor, as the description fits',
						'Both are equally likely',
						'It can’t be judged without his age'
					],
					why: 'The base rate (Basisrate) matters more than a vague description.'
				},
				{
					text: 'What is more likely: that a share falls, or that it falls because of a strike?',
					answer: 'That it falls',
					wrong: [
						'That it falls because of a strike',
						'Both are equally likely',
						'It depends on the company'
					],
					why: 'The second is a part of the first. Details make a story more plausible, but less likely (conjunction fallacy).'
				},
				{
					text: 'Which of these are anchoring?',
					correct: [
						'An offer in a negotiation is oriented on the first price named',
						'A share seems cheap because it cost twice as much last year'
					],
					wrong: [
						'A share is bought because it was in the news',
						'A share is sold because others sell'
					],
					why: 'The first number influences the judgment, even if it says nothing about the value.'
				}
			],
			hard: [
				{
					text: 'A small and a large clinic record days on which more than 60% of the babies are girls. Which has more of them?',
					answer: 'The small one',
					wrong: ['The large one', 'Both the same', 'It depends on the country'],
					why: 'Small samples deviate more from the average. People often forget that (law of small numbers).'
				},
				{
					text: 'Plane crashes are in all media, and many now consider flying more dangerous than driving. Which heuristic is that?',
					answer: 'Availability',
					wrong: ['Representativeness', 'Anchoring', 'Affect'],
					why: 'What is easy to remember seems more frequent (Verfügbarkeitsheuristik).'
				},
				{
					text: 'A test is right in 95% of cases. One in 1,000 has the illness. What is true for somebody with a positive result?',
					correct: ['They are probably healthy', 'The illness is now more likely than before'],
					wrong: ['They are ill with 95%', 'The test tells nothing'],
					why: 'Among 1,000 people, about 50 healthy ones test positive, but only one who is ill. So it is about 2%.'
				}
			]
		},
		investors: {
			easy: [
				{
					text: 'What is the disposition effect?',
					answer: 'Winners are sold too early, losers too late',
					wrong: [
						'Winners are kept too long, losers sold too early',
						'Only shares of the home country are bought',
						'Shares are bought on Mondays'
					],
					why: 'Gains are secured, while losses are kept in the hope of getting back to the purchase price.'
				},
				{
					text: 'You have paid for a film that is boring. What should you do, if you act rationally?',
					answer: 'Ignore the price and leave',
					wrong: ['Stay, as you have paid', 'Stay for at least half of it', 'Buy another ticket'],
					why: 'The money is gone in either case (sunk costs, versunkene Kosten). Only the future matters.'
				},
				{
					text: 'Which mistakes do private investors typically make?',
					correct: [
						'They buy after prices have risen',
						'They trade too often',
						'They own too few different shares'
					],
					wrong: [
						'They pay too much attention to fees',
						'They diversify too much across countries'
					],
					why: 'All of them lower the return, compared to a broad and cheap fund.'
				}
			],
			medium: [
				{
					text: 'A project has cost millions and will never pay off, but is continued. What explains it best?',
					answer: 'Sunk cost effect',
					wrong: ['Certainty effect', 'Availability heuristic', 'Conjunction fallacy'],
					why: 'Stopping would mean admitting a loss. The same happens to investors who buy more of a falling share.'
				},
				{
					text: 'What is home bias?',
					answer: 'Too much money is invested in the own country',
					wrong: [
						'Houses are preferred to shares',
						'Trades are made from home',
						'Foreign shares are overrated'
					],
					why: 'What is familiar seems less risky. It gives away diversification.'
				},
				{
					text: 'What does cyclical behavior (zyklisches Verhalten) look like?',
					correct: ['Buying in a boom', 'Selling in a crash'],
					wrong: ['Buying the same amount every month', 'Selling after prices have risen a lot'],
					why: 'It makes swings stronger. Anticyclical investors do the opposite, and savings plans avoid the question.'
				}
			],
			hard: [
				{
					text: 'Which rules help against one’s own biases?',
					correct: [
						'Write down the reasons before buying',
						'Set limits for selling in advance',
						'Invest in a broad fund automatically'
					],
					wrong: ['Check prices every hour', 'Ask only friends who own the same shares'],
					why: 'Fixed rules take emotions out of the decision. Checking often makes losses more visible.'
				},
				{
					text: 'Why do people check a rising market more often than a falling one?',
					answer: 'Bad news is avoided',
					wrong: [
						'Rising markets are riskier',
						'Falling markets are closed',
						'Rising prices are published more often'
					],
					why: 'This “ostrich effect” avoids unpleasant feelings (kognitive Dissonanz).'
				},
				{
					text: 'An investor treats dividends as spending money, but never sells a share for it. What is this called?',
					answer: 'Mental accounting',
					wrong: ['Risk premium', 'Diversification', 'Arbitrage'],
					why: 'Money is money, whatever its source. Mentale Kontoführung treats it as if it lay in separate accounts.'
				}
			]
		}
	})
};
