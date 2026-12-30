import { buildPrompt } from "@/lib/ai/prompts";
import { AiError, generate, providerStatus } from "@/lib/ai/provider";
import { outputs, requestSchema } from "@/lib/ai/schemas";

/** Set by Vercel: the production domain, the branch domain and the deployment's own address. */
const vercelHosts = [
  process.env.VERCEL_PROJECT_PRODUCTION_URL,
  process.env.VERCEL_BRANCH_URL,
  process.env.VERCEL_URL,
].filter((host): host is string => Boolean(host));

/** This app has no login, so only answer requests that come from the app's own pages. */
function blocked(request: Request) {
  const host = request.headers.get("host") ?? "";
  const allowed = (process.env.ALLOWED_HOSTS || "localhost,127.0.0.1").split(",").concat(vercelHosts);
  if (!allowed.includes(host.replace(/:\d+$/, ""))) return true;
  const origin = request.headers.get("origin");
  return Boolean(origin) && new URL(origin!).host !== host;
}

const fail = (error: string, status: number) => Response.json({ error }, { status });

export async function GET(request: Request) {
  if (blocked(request)) return fail("Forbidden", 403);
  return Response.json(await providerStatus());
}

export async function POST(request: Request) {
  if (blocked(request) || !request.headers.get("content-type")?.includes("application/json")) {
    return fail("Forbidden", 403);
  }
  const parsed = requestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return fail(`Invalid input: ${issue.path.slice(1).join(".")} ${issue.message}`, 400);
  }
  const { input, provider, model } = parsed.data;
  try {
    const { result, via } = await generate({
      provider,
      model,
      ...buildPrompt(input),
      schema: outputs[input.task],
    });
    // Long dashes are the most obvious "a machine wrote this" tell in a message meant to be sent.
    const tidy = (text: string) => text.replace(/\s*—\s*|\s+–\s+/g, ", ");
    if ("example" in result) result.example = tidy(result.example);
    if ("askQuestion" in result) {
      result.askQuestion = tidy(result.askQuestion);
      result.showBenefit = tidy(result.showBenefit);
      result.suggestStep = tidy(result.suggestStep);
    }
    if ("suggestedReplies" in result) {
      const { short, friendly, nextStep } = result.suggestedReplies;
      result.suggestedReplies = { short: tidy(short), friendly: tidy(friendly), nextStep: tidy(nextStep) };
    }
    return Response.json({ result, via });
  } catch (error) {
    if (error instanceof AiError) return fail(error.message, error.status);
    console.error("AI request failed:", error instanceof Error ? error.message : error);
    return fail("Something went wrong while contacting the AI.", 500);
  }
}
