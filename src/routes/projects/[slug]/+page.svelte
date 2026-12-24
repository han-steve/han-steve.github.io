<script lang="ts">
	import Seo from '$lib/components/Seo.svelte';
	import DetailSheet from '$lib/components/DetailSheet.svelte';
	let { data } = $props();
</script>
<Seo title="{data.project.title} — Steve Han" description={data.project.description} image="/assets/social/{data.project.slug}.jpg" imageAlt="{data.project.title}. {data.project.description}" />
{#key data.project.slug}<DetailSheet detail={{ kind: 'project', item: data.project }} />{/key}
