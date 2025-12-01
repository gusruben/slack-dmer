import { markdownToBlocks } from "@tryfabric/mack";

// config
const SLACK_INSTANCE = "hackclub.enterprise.slack.com";
const USER_IDS = ["U01MZK6FL6F"];
const MESSAGE = decodeHtmlEntities(await markdownToBlocks(
	`Hello world! Markdown works here.`,
));


const VERBOSE = true;
// delay between sending messages
const DELAY = 1000;


function decodeHtmlEntities(obj: any): any {
	if (typeof obj === "string") {
		return obj.replace(/&#39;/g, "'").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"');
	}
	if (Array.isArray(obj)) {
		return obj.map(decodeHtmlEntities);
	}
	if (obj && typeof obj === "object") {
		return Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, decodeHtmlEntities(v)]));
	}
	return obj;
}

async function openDM(userId: string): Promise<{ channelId: string; alreadyOpen: boolean; }> {
	const form = new URLSearchParams();
	form.append("token", import.meta.env.SLACK_XOXC_TOKEN as string);
	form.append("users", userId);

	const res = await fetch(`https://${SLACK_INSTANCE}/api/conversations.open`, {
		method: "POST",
		headers: {
			"Content-Type": "application/x-www-form-urlencoded",
			"Cookie": `d=${import.meta.env.SLACK_XOXD_TOKEN}`,
		},
		body: form.toString(),
	});
	const data = (await res.json()) as any;
	if (!data.ok) {
		throw new Error(`Failed to open DM with ${userId}: ${data.error}`);
	}
	return {
		channelId: data.channel.id,
		alreadyOpen: data.already_open ?? false,
	};
}

async function closeDM(channelId: string): Promise<void> {
	const form = new URLSearchParams();
	form.append("token", import.meta.env.SLACK_XOXC_TOKEN as string);
	form.append("channel", channelId);

	const res = await fetch(`https://${SLACK_INSTANCE}/api/conversations.close`, {
		method: "POST",
		headers: {
			"Content-Type": "application/x-www-form-urlencoded",
			"Cookie": `d=${import.meta.env.SLACK_XOXD_TOKEN}`,
		},
		body: form.toString(),
	});
	const data = (await res.json()) as any;
	if (!data.ok) {
		throw new Error(`Failed to close DM: ${data.error}`);
	}
}

async function sendMessage(channelId: string, blocks: any): Promise<void> {
	const form = new URLSearchParams();
	form.append("token", import.meta.env.SLACK_XOXC_TOKEN as string);
	form.append("channel", channelId);
	form.append("blocks", JSON.stringify(blocks));

	const res = await fetch(`https://${SLACK_INSTANCE}/api/chat.postMessage`, {
		method: "POST",
		headers: {
			"Content-Type": "application/x-www-form-urlencoded",
			"Cookie": `d=${import.meta.env.SLACK_XOXD_TOKEN}`,
		},
		body: form,
	});
	const data = (await res.json()) as any;
	if (!data.ok) {
		throw new Error(`Failed to send message: ${data.error}`);
	}
}

async function sleep(ms: number): Promise<void> {
	return new Promise(resolve => setTimeout(resolve, ms));
}

async function main() {
	console.log(`Sending DMs to ${USER_IDS.length} users...`);

	// deduped version
	for (const userId of [...new Set(USER_IDS)]) {
	// for (const userId of USER_IDS) {
		VERBOSE && console.log(`Opening DM with ${userId}...`);
		const { channelId, alreadyOpen } = await openDM(userId);
		VERBOSE && console.log(`Sending message to ${userId}...`);
		await sendMessage(channelId, MESSAGE);
		if (!alreadyOpen) {
			VERBOSE && console.log(`Closing newly created DM with ${userId}...`);
			await closeDM(channelId);
		}
		console.log(`Sent to ${userId}`);
		await sleep(DELAY);
	}

	console.log("Done!");
}

main();