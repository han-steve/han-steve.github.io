export interface ExperienceItem {
	slug: string;
	company: string;
	role: string;
	period: string;
	description: string;
	location: string;
	sections: {
		title?: string;
		body: string | string[];
		figure?: { image: string; alt: string; width: number; height: number; caption: string };
		articles?: { title: string; date: string; url: string }[];
	}[];
	links?: { label: string; url: string }[];
}

export const experience: ExperienceItem[] = [
	{
		slug: 'roblox',
		company: 'Roblox',
		role: 'Senior Software Engineer',
		period: '2023 — present',
		location: 'San Mateo, California',
		description: 'I work on our Slack-based agent and the platform behind it, which also powers automatic model optimization and our software factory. My earlier work was on GPU inference clusters and our Ray platform for training and batch jobs.',
		sections: [
			{
				title: 'Agent infrastructure',
				body: [
					'Helped build a Slack-based agent and the Kubernetes infrastructure it runs on. About 1,000 people use it each month, and it gets tagged about 2,000 times a day.',
					'We also use the platform to power other agents, such as automatic model optimization and our software factory.',
					'Built a Kubernetes sandbox provider with agent-sandbox and gVisor. I use Temporal to orchestrate the sandbox lifecycle, so a sandbox is recycled after just 2 minutes of inactivity. The next message in the Slack thread reconnects it to its files in cloud storage.',
					'Questions from users of our ML Platform used to interrupt our team throughout the day. I built a Slack bot to help researchers debug their training jobs. It’s handled over 6,000 messages.',
					'Contributed to agent infrastructure for Build, Roblox’s tool for creating games from text prompts.'
				]
			},
			{
				title: 'GPU inference clusters',
				body: [
					'My teammates and I built GPU inference clusters from scratch at Roblox. The clusters ran active-active across regions and served workloads including safety models. I automated cluster setup with Terraform and Kubernetes and set up Argo CD so teams could deploy models independently through GitOps.',
					'I designed the load balancing and automatic failover. The AWS Application Load Balancer sent requests directly to NGINX pods, removing a network hop. I fixed downtime during NGINX redeploys and spread replicas across nodes so we could upgrade a cluster while it served traffic.',
					'Used local NVMe storage to bring new serving capacity online faster.',
					'The new clusters ran larger safety models at lower cost. Roblox reported that one handled 370,000 requests per second at peak.'
				],
				articles: [
					{
						title: 'How Roblox Uses AI to Moderate Content on a Massive Scale',
						date: 'July 2025',
						url: 'https://about.roblox.com/newsroom/2025/07/roblox-ai-moderation-massive-scale'
					},
					{
						title: 'The Infrastructure Supporting Record-Breaking Experiences',
						date: 'June 2025',
						url: 'https://about.roblox.com/newsroom/2025/06/roblox-infrastructure-supporting-record-breaking-games'
					}
				]
			},
			{
				title: 'ML Platform',
				body: [
					'Maintained Kubeflow, Istio, the LLM Batch API, and production Kubernetes clusters with more than 3,000 nodes.',
					'Adapted KubeRay to Roblox’s schedulers and built the Go job service and dashboard. The platform handled more than 100 jobs a day.',
					'I built the Ray training environment and enabled RDMA between GPU nodes. The 3D foundation model team could train in our data center at lower cost than on AWS. The team also processed petabytes of data with Ray, and I enabled EFA for training on AWS.',
					'Built a cloud IDE by integrating Coder with Ray. The workspace ran on the Ray head node, so researchers could keep their editor open while idle GPU workers scaled to zero.'
				],
				articles: [{
					title: 'Running AI Inference at Scale in the Hybrid Cloud',
					date: 'September 2024',
					url: 'https://about.roblox.com/newsroom/2024/09/running-ai-inference-at-scale-in-the-hybrid-cloud'
				}]
			},
			{
				title: 'Labeling 3D assets on idle GPUs',
				body: [
					'Managed GPU allocations across shared Kubernetes nodes.',
					'Used spare GPUs to label 100 million assets for a 3D foundation model. Labeling jobs could pause when training reclaimed the GPUs and resume later.'
				]
			}
		],
		links: [
			{ label: 'Ray Summit 2025: training 3D foundation models', url: 'https://www.youtube.com/watch?v=FhZaVU5-2xE' },
			{ label: 'Ray Summit 2024: batch inference', url: 'https://www.youtube.com/watch?v=BN1CVDZjQRE' },
			{ label: 'My dashboard contribution to KubeRay', url: 'https://github.com/kuberay-project/kuberay/pull/3507' }
		]
	},
	{
		slug: 'amazon',
		company: 'Amazon',
		role: 'Software Development Engineer Intern',
		period: 'Summers 2021 & 2022',
		location: 'Seattle, Washington',
		description: 'I built a web app used by more than 200 Amazon leaders in a mentorship program and automated the emails staff sent by hand every quarter.',
		sections: [
			{
				body: 'Over two summer internships, I built a mentorship app for more than 200 Amazon leaders. I wrote the frontend in React, stored program data in DynamoDB and deployed the app with AWS CDK.'
			},
			{
				body: 'Staff were sending more than 600 emails by hand every quarter. I wrote a Go service that queued the messages in SQS and sent them through SES.'
			}
		]
	},
	{
		slug: 'orca',
		company: 'Orca',
		role: 'Founding Engineer',
		period: 'February — July 2022',
		location: 'Austin, Texas',
		description: 'A payments app for UT Austin students. I built the mobile app and launch site.',
		sections: [
			{
				body: 'Orca was a payments app for UT Austin students to send money and split bills. I worked with two friends as a founding engineer and built the mobile app in React Native. We were in Y Combinator’s Winter 2022 batch.',
				figure: {
					image: '/assets/experience/orca-bill-splitting.png',
					alt: 'Orca’s group expense screen lists shared trip costs and shows who has paid.',
					width: 512,
					height: 1008,
					caption: 'In our app, friends could split gas and Airbnb costs in one thread and see who still owed money.'
				}
			},
			{
				body: 'I built our launch site and made our campus ads. We used a Gong Cha deal to show students how cash back worked.'
			}
		]
	},
	{
		slug: 'dive-chat',
		company: 'Dive Chat',
		role: 'Software Engineer',
		period: 'August 2020 — April 2022',
		location: 'Austin, Texas',
		description: 'Group chats and a shared event calendar for college organizations. I rewrote the web app and worked on mobile sign-up.',
		sections: [
			{
				body: 'Dive was an event planning and chat app for college groups. Each group had chat channels and a calendar where members could RSVP to events. I rewrote the web app in React and TypeScript, using Redux and Firebase.',
				figure: {
					image: '/assets/experience/dive-calendar.webp',
					alt: 'Dive’s mobile Events screen has RSVP filters and illustrated cards for a drive-in movie and a hike.',
					width: 496,
					height: 644,
					caption: 'Dive Chat gave college groups a place to chat and organize events.'
				}
			},
			{
				body: 'I worked with our designers on mobile sign-up and connected the new screens to Firebase.'
			}
		]
	}
];
