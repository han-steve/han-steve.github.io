<script lang="ts">
	import { onMount } from 'svelte';
	import { DECISIONS_PER_SECOND, FALLEN, MAX_STEER, decide, newRide, step } from '$lib/scooter';

	type Mode = 'idle' | 'you' | 'policy' | 'down';
	type Point = [x: number, y: number, z: number];

	const PACE = 1 / 5; // At real speed it falls faster than a person can react.
	const TICK = 1 / 240;
	const TILE = 1.5;
	const DISTANCE = 3.5; // From the camera to the scooter, in meters.

	let mode = $state<Mode>('idle');
	let seconds = $state(0);
	let best = $state(0);
	let message = $state('');
	let angle = $state(0); // Degrees, in steps of five so a screen reader isn't flooded.
	let stage: HTMLDivElement;
	let canvas: HTMLCanvasElement;

	let ride = newRide();
	let trail: [number, number][] = [];
	let camera = { heading: 0, x: 0, z: 0 };
	let rider = $state<'you' | 'policy'>('you');
	let steerRate = 0;
	let target = 0; // Where the visitor is holding the handlebars.
	let held = 0; // -1 or 1 while an arrow key is down.
	let grip: { id: number; x: number } | undefined;
	let untilDecision = 0;
	let settle = 0;
	let frame = 0;
	let last = 0;
	let visible = false;
	let colors = { ink: '#171717', muted: '#666', tile: '#e9e9ea' };

	function start(by: 'you' | 'policy') {
		rider = by;
		ride = newRide((Math.random() < 0.5 ? -1 : 1) * (0.012 + Math.random() * 0.01));
		trail = [];
		camera = { heading: 0, x: 0, z: 0 };
		steerRate = target = held = untilDecision = settle = seconds = 0;
		grip = undefined;
		message = '';
		mode = by;
		stage.focus({ preventScroll: true });
		run();
	}

	function nudge(direction = Math.random() < 0.5 ? -1 : 1) {
		if (mode === 'policy') ride.leanRate += direction * 0.9;
	}

	function fall() {
		const time = seconds.toFixed(1);
		if (rider === 'you') {
			const record = best > 0 && seconds > best;
			best = Math.max(best, seconds);
			message = `You kept it up for ${time} seconds${record ? ', your best yet' : ''}.`;
		} else message = `It went down after ${time} seconds.`;
		mode = 'down';
	}

	function advance(elapsed: number) {
		if (mode === 'down') {
			// Let it finish tipping, then lie still.
			settle += elapsed;
			const flat = Math.sign(ride.lean) * 1.42;
			ride.lean += (flat - ride.lean) * Math.min(1, elapsed * 9);
			return;
		}
		seconds += elapsed;
		for (let left = elapsed * PACE; left > 0; left -= TICK) {
			if (mode === 'policy') {
				untilDecision -= TICK;
				if (untilDecision <= 0) {
					steerRate = decide(ride);
					untilDecision += 1 / DECISIONS_PER_SECOND;
				}
			} else {
				if (held) target = Math.max(-MAX_STEER, Math.min(MAX_STEER, target + held * TICK));
				else if (!grip) target = 0;
				steerRate = Math.max(-2.1, Math.min(2.1, (target - ride.steer) * 14));
			}
			step(ride, steerRate, TICK);
			if (Math.abs(ride.lean) > FALLEN) return fall();
		}
		angle = Math.round((ride.steer * 36) / Math.PI) * 5;
		trail.push([ride.x + Math.sin(ride.heading) * 0.45, ride.z + Math.cos(ride.heading) * 0.45]);
		if (trail.length > 260) trail.shift();
	}

	function run() {
		cancelAnimationFrame(frame);
		last = performance.now();
		frame = requestAnimationFrame(loop);
	}
	function loop(now: number) {
		const elapsed = Math.min(0.05, (now - last) / 1000);
		last = now;
		advance(elapsed);
		// Trail the scooter's heading so a turn is visible before the view catches up.
		camera.heading += (ride.heading - camera.heading) * Math.min(1, elapsed * 1.6);
		camera.x = ride.x;
		camera.z = ride.z;
		draw();
		const moving = mode === 'you' || mode === 'policy' || (mode === 'down' && settle < 1);
		if (moving && visible && !document.hidden) frame = requestAnimationFrame(loop);
	}

	function draw() {
		const context = canvas.getContext('2d');
		if (!context) return;
		const scale = Math.min(2, devicePixelRatio || 1);
		const width = canvas.clientWidth;
		const height = canvas.clientHeight;
		if (!width) return;
		if (canvas.width !== Math.round(width * scale) || canvas.height !== Math.round(height * scale)) {
			canvas.width = Math.round(width * scale);
			canvas.height = Math.round(height * scale);
		}
		context.setTransform(scale, 0, 0, scale, 0, 0);
		context.clearRect(0, 0, width, height);
		context.lineCap = context.lineJoin = 'round';

		// A camera behind and slightly beside the scooter, tilted down at the floor.
		const yaw = camera.heading + 0.3;
		const tilt = 0.24;
		const eye: Point = [camera.x - Math.sin(yaw) * DISTANCE, 1.5, camera.z - Math.cos(yaw) * DISTANCE];
		const focal = height * 1.55;
		const project = ([x, y, z]: Point) => {
			const dx = x - eye[0], dy = y - eye[1], dz = z - eye[2];
			const ahead = dx * Math.sin(yaw) + dz * Math.cos(yaw);
			const depth = ahead * Math.cos(tilt) - dy * Math.sin(tilt);
			const rise = ahead * Math.sin(tilt) + dy * Math.cos(tilt);
			const side = dx * Math.cos(yaw) - dz * Math.sin(yaw);
			return { x: width / 2 + (focal * side) / depth, y: height * 0.45 - (focal * rise) / depth, depth };
		};
		const path = (points: Point[]) => {
			const drawn = points.map(project);
			if (drawn.some((point) => point.depth < 0.2)) return false;
			context.beginPath();
			drawn.forEach((point, i) => (i ? context.lineTo(point.x, point.y) : context.moveTo(point.x, point.y)));
			return true;
		};

		context.fillStyle = colors.tile;
		const column = Math.round(camera.x / TILE), row = Math.round(camera.z / TILE);
		for (let i = column - 16; i <= column + 16; i++) {
			for (let j = row - 16; j <= row + 16; j++) {
				if ((i + j) % 2) continue;
				const x = i * TILE, z = j * TILE;
				const distance = Math.hypot(x - ride.x, z - ride.z);
				if (distance > 22) continue;
				context.globalAlpha = 1 - distance / 22;
				if (path([[x, 0, z], [x + TILE, 0, z], [x + TILE, 0, z + TILE], [x, 0, z + TILE]])) context.fill();
			}
		}

		context.strokeStyle = colors.muted;
		context.lineWidth = 1.5;
		for (let i = 1; i < trail.length; i++) {
			context.globalAlpha = (i / trail.length) * 0.7;
			if (path([[trail[i - 1][0], 0.004, trail[i - 1][1]], [trail[i][0], 0.004, trail[i][1]]])) context.stroke();
		}
		context.globalAlpha = 1;

		// Scooter coordinates are right, up and forward of the point where it meets the floor.
		const sinHeading = Math.sin(ride.heading), cosHeading = Math.cos(ride.heading);
		const place = (right: number, up: number, forward: number): Point => {
			const { lean } = ride;
			const across = right * Math.cos(lean) + up * Math.sin(lean);
			return [
				ride.x + across * cosHeading + forward * sinHeading,
				Math.max(0.01, up * Math.cos(lean) - right * Math.sin(lean)),
				ride.z - across * sinHeading + forward * cosHeading
			];
		};
		const thickness = (meters: number) => (focal * meters) / DISTANCE;
		const wheel = (forward: number, steer: number) =>
			Array.from({ length: 25 }, (_, i) => {
				const turn = (i / 24) * Math.PI * 2;
				const along = Math.cos(turn) * 0.12;
				return place(along * Math.sin(steer), 0.12 + Math.sin(turn) * 0.12, forward + along * Math.cos(steer));
			});
		const line = (points: Point[], meters: number, color = colors.ink) => {
			if (!path(points)) return;
			context.strokeStyle = color;
			context.lineWidth = thickness(meters);
			context.stroke();
		};

		// Shadow, deck, wheels, stem and handlebars, from the floor up.
		context.globalAlpha = 0.16;
		const shade = (points: Point[], meters: number) =>
			line(points.map(([x, , z]) => [x, 0.004, z]), meters, '#000');
		shade([place(0, 0.1, -0.45), place(0, 0.1, 0.42)], 0.14);
		shade([place(0, 0.1, 0.42), place(0, 1, 0.3)], 0.05);
		context.globalAlpha = 1;
		for (const [forward, steer] of [[0.47, ride.steer], [-0.47, 0]] as const) {
			if (path(wheel(forward, steer))) {
				context.fillStyle = context.strokeStyle = colors.ink;
				context.lineWidth = thickness(0.05);
				context.fill();
				context.stroke();
			}
		}
		line([place(0, 0.15, -0.36), place(0, 0.15, 0.36)], 0.13, colors.muted);
		line([place(0, 0.16, 0.44), place(0, 1, 0.3)], 0.045);
		const reach = 0.23;
		line(
			[-1, 1].map((side) => place(side * reach * Math.cos(ride.steer), 1, 0.3 - side * reach * Math.sin(ride.steer))),
			0.05
		);
	}

	function press(event: KeyboardEvent) {
		if (event.target !== stage) return;
		const direction = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
		if (!direction || event.metaKey || event.ctrlKey || event.altKey) return;
		if (mode === 'you') {
			event.preventDefault();
			// Reversing should bite at once, not first unwind the opposite lock.
			if (held !== direction && target * direction < 0) target = 0;
			held = direction;
		} else if (mode === 'policy' && !event.repeat) {
			event.preventDefault();
			nudge(direction);
		}
	}
	function lift(event: KeyboardEvent) {
		if ((event.key === 'ArrowLeft' && held < 0) || (event.key === 'ArrowRight' && held > 0)) held = 0;
	}
	function grab(event: PointerEvent) {
		if (event.button !== 0) return;
		if (mode === 'policy') {
			const box = stage.getBoundingClientRect();
			nudge(event.clientX < box.x + box.width / 2 ? 1 : -1);
		} else if (mode === 'you') {
			grip = { id: event.pointerId, x: event.clientX };
			stage.setPointerCapture(event.pointerId);
		}
	}
	function drag(event: PointerEvent) {
		if (event.pointerId !== grip?.id) return;
		const travel = (event.clientX - grip.x) / Math.min(160, stage.clientWidth * 0.32);
		target = Math.max(-1, Math.min(1, travel)) * MAX_STEER;
	}
	function release(event: PointerEvent) {
		if (event.pointerId === grip?.id) grip = undefined;
	}

	onMount(() => {
		const paint = () => {
			const style = getComputedStyle(stage);
			colors = {
				ink: style.getPropertyValue('--ink').trim(),
				muted: style.getPropertyValue('--muted').trim(),
				tile: getComputedStyle(canvas).color // Resolved, unlike a custom property.
			};
			draw();
		};
		const resume = () => {
			if (!visible || document.hidden) cancelAnimationFrame(frame);
			else if (mode === 'you' || mode === 'policy') run();
		};
		const theme = new MutationObserver(paint);
		theme.observe(document.documentElement, { attributeFilter: ['data-theme'] });
		const size = new ResizeObserver(() => draw());
		size.observe(canvas);
		const sight = new IntersectionObserver(([entry]) => {
			visible = entry.isIntersecting;
			resume();
		});
		sight.observe(stage);
		document.addEventListener('visibilitychange', resume);
		paint();
		return () => {
			cancelAnimationFrame(frame);
			theme.disconnect();
			size.disconnect();
			sight.disconnect();
			document.removeEventListener('visibilitychange', resume);
		};
	});
</script>

<figure class="balance">
	<div class="scene">
	<div class="stage" class:riding={mode === 'you'} role="slider" tabindex="0" bind:this={stage}
		aria-label="Handlebars" aria-valuemin={-35} aria-valuemax={35} aria-valuenow={angle}
		aria-valuetext={angle ? `${Math.abs(angle)} degrees ${angle < 0 ? 'left' : 'right'}` : 'Straight ahead'}
		onkeydown={press} onkeyup={lift} onblur={() => (held = 0)}
		onpointerdown={grab} onpointermove={drag} onpointerup={release} onpointercancel={release}>
		<canvas bind:this={canvas} aria-hidden="true"></canvas>
	</div>
		{#if mode !== 'idle'}<span class="clock" aria-hidden="true">{seconds.toFixed(1)} s</span>{/if}
		<p class="result" role="status">{message}</p>
	</div>
	<div class="actions">
		<button class="button-link primary-link" onclick={() => start('you')}>
			{mode === 'you' ? 'Start over' : mode === 'down' && rider === 'you' ? 'Try again' : 'Steer it yourself'}
		</button>
		{#if mode === 'policy'}
			<button class="button-link" onclick={() => nudge()}>Nudge it</button>
		{:else}
			<button class="button-link" onclick={() => start('policy')}>Watch it balance</button>
		{/if}
	</div>
	<figcaption>
		Hold the arrow keys, or drag left and right, and steer into the fall. This is a simplified
		scooter at a fifth of real speed. “Watch it balance” uses a small network trained for this
		page, not the controller from my project.
	</figcaption>
</figure>

<style>
	.balance { margin: 1.5rem 0 0; }
	.scene { position: relative; }
	.stage {
		position: relative; overflow: hidden; border-radius: .5rem; background: var(--soft);
		aspect-ratio: 16 / 9; min-height: 240px; width: 100%;
		touch-action: pan-y; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none;
	}
	.stage.riding { touch-action: none; cursor: ew-resize; }
	.stage:focus-visible { outline: 2px solid var(--muted); outline-offset: 3px; border-radius: .5rem; }
	canvas {
		display: block; position: absolute; inset: 0; width: 100%; height: 100%;
		color: #e3e3e6; color: light-dark(#e3e3e6, #35353a); /* The darker floor tile. */
	}
	.clock {
		position: absolute; top: 14px; left: 16px; font-size: 20px; font-weight: 600; line-height: 1;
		font-variant-numeric: tabular-nums; pointer-events: none;
	}
	.balance .result {
		position: absolute; top: 14px; right: 16px; left: 90px; margin: 0;
		text-align: right; font-size: 14px; line-height: 1.4; color: var(--ink); pointer-events: none;
	}
	.actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px; }
	figcaption { margin-top: 10px; font-size: .875rem; line-height: 1.5; }
	@media print { .balance { display: none; } }
</style>
