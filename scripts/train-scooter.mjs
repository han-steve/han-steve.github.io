// Trains the tiny network in src/lib/scooter-policy.json with an evolution strategy.
// Like the original project, a ride scores one point for every step it stays upright.
// Run on M2: node scripts/train-scooter.mjs
import { readFile, writeFile } from 'node:fs/promises';
import { transformWithEsbuild } from 'vite';

const file = 'src/lib/scooter.ts';
const source = (await readFile(file, 'utf8')).replace(/import weights.*\n/, 'const weights = undefined;\n');
const { code } = await transformWithEsbuild(source, file, { sourcemap: false });
const { step, decide, newRide, FALLEN, DECISIONS_PER_SECOND } = await import(
	'data:text/javascript,' + encodeURIComponent(code)
);

let state = 233; // Repeatable runs.
const random = () => {
	state = (state + 0x6d2b79f5) | 0;
	let t = Math.imul(state ^ (state >>> 15), 1 | state);
	t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
	return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const normal = () => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());

const UNITS = 6;
const size = UNITS * 4 + 5 * (UNITS + 1);
const unpack = (v) => ({
	hidden: Array.from({ length: UNITS }, (_, i) => v.slice(i * 4, i * 4 + 4)),
	output: Array.from({ length: 5 }, (_, i) => v.slice(UNITS * 4 + i * (UNITS + 1), UNITS * 4 + (i + 1) * (UNITS + 1)))
});
const STEPS = 20 * DECISIONS_PER_SECOND;
function score(vector, rides, seed) {
	const policy = unpack(vector);
	const keep = state;
	state = seed; // Every candidate faces the same starts and shoves.
	let total = 0;
	for (let n = 0; n < rides; n++) {
		const ride = newRide((random() - 0.5) * 0.4);
		for (let i = 0; i < STEPS; i++) {
			if (random() < 1 / 45) ride.leanRate += (random() - 0.5) * 2.4;
			const rate = decide(ride, policy);
			for (let k = 0; k < 8; k++) step(ride, rate, 1 / DECISIONS_PER_SECOND / 8);
			if (Math.abs(ride.lean) > FALLEN) break;
			// One point per upright step, with a little less for a wild lean.
			total += 1 - 0.6 * Math.abs(ride.lean) - 0.3 * Math.abs(ride.steer);
		}
	}
	state = keep;
	return total / rides / STEPS;
}

let mean = Array.from({ length: size }, () => normal() * 0.3);
let spread = Array.from({ length: size }, () => 0.8);
console.log('before training', score(mean, 200, 99).toFixed(3));
for (let generation = 1; generation <= 140; generation++) {
	const seed = 1000 + generation;
	const elite = Array.from({ length: 160 }, () => mean.map((m, i) => m + normal() * spread[i]))
		.map((v) => ({ v, s: score(v, 10, seed) }))
		.sort((a, b) => b.s - a.s)
		.slice(0, 20);
	mean = mean.map((_, i) => elite.reduce((sum, e) => sum + e.v[i], 0) / elite.length);
	spread = mean.map((m, i) => Math.sqrt(elite.reduce((sum, e) => sum + (e.v[i] - m) ** 2, 0) / elite.length) + 0.02);
	if (generation % 20 === 0) console.log('generation', generation, score(mean, 200, 99).toFixed(3));
}
const round = (rows) => rows.map((row) => row.map((w) => Number(w.toFixed(3))));
const { hidden, output } = unpack(mean);
const policy = { hidden: round(hidden), output: round(output) };
await writeFile('src/lib/scooter-policy.json', JSON.stringify(policy) + '\n');

// Held-out check: how often does it survive a minute of the same shoves?
let upright = 0;
state = 4242;
for (let n = 0; n < 500; n++) {
	const ride = newRide((random() - 0.5) * 0.4);
	let ok = true;
	for (let i = 0; i < 60 * DECISIONS_PER_SECOND && ok; i++) {
		if (random() < 1 / 45) ride.leanRate += (random() - 0.5) * 2.4;
		const rate = decide(ride, policy);
		for (let k = 0; k < 8; k++) step(ride, rate, 1 / DECISIONS_PER_SECOND / 8);
		ok = Math.abs(ride.lean) <= FALLEN;
	}
	upright += ok;
}
console.log(`held-out: ${upright}/500 rides stayed up for a minute`);
// And what no steering at all looks like.
let sum = 0;
for (let n = 0; n < 500; n++) {
	const ride = newRide((random() - 0.5) * 0.4);
	let t = 0;
	while (Math.abs(ride.lean) <= FALLEN && t < 20) { step(ride, 0, 1 / 240); t += 1 / 240; }
	sum += t;
}
console.log('no steering: falls after', (sum / 500).toFixed(2), 's on average');
