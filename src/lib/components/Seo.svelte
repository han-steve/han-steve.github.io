<script lang="ts">
	import { page } from '$app/stores';
	let {
		title,
		description,
		image = '/assets/social.png',
		imageAlt = 'Steve Han. I build AI infrastructure for agents, distributed training, and production inference.',
		noindex = false,
		article = false,
		schema
	}: {
		title: string;
		description: string;
		image?: string;
		imageAlt?: string;
		noindex?: boolean;
		article?: boolean;
		schema?: Record<string, unknown>;
	} = $props();
	const origin = import.meta.env.VITE_SITE_ORIGIN || 'https://hansteve.com';
	const preview = import.meta.env.VITE_INCLUDE_DRAFTS === 'true';
	const jsonLd = $derived(
		schema && JSON.stringify({ '@context': 'https://schema.org', ...schema }).replace(/</g, '\\u003c')
	);
</script>

<svelte:head>
	<title>{title}</title><meta name="description" content={description} /><link
		rel="canonical"
		href="{origin}{$page.url.pathname}"
	/>
	<meta property="og:title" content={title} /><meta
		property="og:description"
		content={description}
	/><meta property="og:type" content={article ? 'article' : 'website'} /><meta
		property="og:url"
		content="{origin}{$page.url.pathname}"
	/><meta property="og:image" content="{origin}{image}" /><meta
		property="og:image:width"
		content="1200"
	/><meta property="og:image:height" content="630" /><meta
		property="og:image:alt"
		content={imageAlt}
	/><meta
		property="og:site_name"
		content="Steve Han"
	/>
	<meta name="twitter:card" content="summary_large_image" /><meta
		name="robots"
		content={noindex || preview ? 'noindex, nofollow' : 'index, follow'}
	/>
	{#if jsonLd}
		<!-- Built from constants in this repository, with every "<" escaped above. -->
		<!-- eslint-disable-next-line svelte/no-at-html-tags -->
		{@html '<script type="application/ld+json">' + jsonLd + '</' + 'script>'}
	{/if}
</svelte:head>
