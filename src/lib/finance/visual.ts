/** What the tools of IuF draw as figures and hints. */

export interface ChartSeries {
	name: string;
	points: readonly (readonly [x: number, y: number])[];
}

export type FinanceVisual =
	/** `_{…}` and `^{…}` for subscripts and superscripts. */
	| { type: 'formula'; lines: string[] }
	| {
			type: 'chart';
			series: ChartSeries[];
			xLabel: string;
			yLabel: string;
			/** Distance between the labels of the axes. */
			xStep: number;
			yStep: number;
			/** Dots at the points, for values that only exist there. */
			dots?: boolean;
	  };

export const formula = (...lines: string[]): FinanceVisual => ({ type: 'formula', lines });
