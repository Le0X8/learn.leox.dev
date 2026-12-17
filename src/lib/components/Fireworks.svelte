<!--
	@component
	For the rarest moments. Fills its positioned parent, and doesn't move for those who prefer that.
-->
<script lang="ts">
	const bursts = [
		{ x: 20, y: 35, delay: 0, color: 'bg-primary' },
		{ x: 75, y: 25, delay: 350, color: 'bg-gold' },
		{ x: 48, y: 50, delay: 700, color: 'bg-primary' },
		{ x: 88, y: 60, delay: 1050, color: 'bg-gold' },
		{ x: 10, y: 65, delay: 1400, color: 'bg-primary' }
	];
	const sparks = 18;
</script>

<div class="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
	{#each bursts as { x, y, delay, color } (x)}
		<div class="absolute" style:left="{x}%" style:top="{y}%">
			{#each { length: sparks }, index (index)}
				<span
					class={['spark absolute size-2 rounded-full', color]}
					style:--angle="{(index * 360) / sparks}deg"
					style:--distance="{index % 2 ? 9 : 5}rem"
					style:--delay="{delay}ms"
				></span>
			{/each}
		</div>
	{/each}
</div>

<style>
	.spark {
		opacity: 0;
	}

	@media (prefers-reduced-motion: no-preference) {
		.spark {
			animation: burst 1400ms var(--delay) cubic-bezier(0.15, 0.8, 0.4, 1) 3;
		}
	}

	@keyframes burst {
		from {
			opacity: 1;
			transform: rotate(var(--angle)) translateX(0);
		}
		60% {
			opacity: 1;
		}
		to {
			opacity: 0;
			transform: rotate(var(--angle)) translateX(var(--distance)) scale(0.2);
		}
	}
</style>
