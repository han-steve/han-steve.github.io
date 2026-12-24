import type { Project } from '$lib/projects';

const warmed = new Set<string>();

function fetchAhead(project: Project) {
	if (warmed.has(project.slug)) return;
	warmed.add(project.slug);
	const cover = project.videos?.[0]?.poster;
	if (cover) {
		const image = new Image();
		image.fetchPriority = 'low';
		image.src = cover;
	}
	if (project.sections.some((section) => section.demo))
		void import('$lib/components/ScooterBalance.svelte').catch(() => {});
}

/** Once a project row is in view and the browser is idle, fetch what its sheet shows first. */
export function warmProject(row: HTMLElement, project: Project) {
	const { connection } = navigator as Navigator & { connection?: { saveData?: boolean } };
	if (connection?.saveData) return;
	const whenIdle = window.requestIdleCallback ?? ((run: () => void) => setTimeout(run, 200));
	const observer = new IntersectionObserver((entries) => {
		if (!entries.some((entry) => entry.isIntersecting)) return;
		observer.disconnect();
		whenIdle(() => fetchAhead(project));
	});
	observer.observe(row);
	return { destroy: () => observer.disconnect() };
}
