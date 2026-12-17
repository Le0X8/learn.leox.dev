<!--
	@component
	Code with the colors of One Monokai. Like an editor, it is dark in the light mode as well.
-->
<script lang="ts">
	import { highlight, type TokenType } from '#lib/highlight.js';

	let { code }: { code: string } = $props();

	const colors: Record<TokenType, string | undefined> = {
		comment: 'text-code-comment italic',
		string: 'text-code-string',
		constant: 'text-code-constant',
		keyword: 'text-code-keyword',
		type: 'text-code-type',
		function: 'text-code-function',
		plain: undefined
	};
</script>

<!-- Every space inside of it would be visible. -->
<!-- prettier-ignore -->
<pre class="overflow-x-auto rounded-md bg-code p-4 text-sm leading-relaxed text-code-foreground"><code>{#each highlight(code) as { type, text }, index (index)}<span class={colors[type]}>{text}</span>{/each}</code></pre>
