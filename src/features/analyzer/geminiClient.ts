const GEMINI_ENDPOINT_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';

export class GeminiApiError extends Error {
  readonly status?: number;

  constructor(message: string, status?: number) {
    super(message);
    this.name = 'GeminiApiError';
    this.status = status;
  }
}

export interface GeminiResponseJson {
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string; thought?: boolean }>;
    };
    finishReason?: string;
  }>;
  error?: {
    message?: string;
  };
}

export function extractGeminiText(data: GeminiResponseJson): string {
  const candidate = data.candidates?.[0];
  const parts = candidate?.content?.parts ?? [];
  const text = parts
    .filter((p) => !p.thought && typeof p.text === 'string')
    .map((p) => p.text ?? '')
    .join('')
    .trim();

  if (text) {
    return text;
  }

  const reason = candidate?.finishReason;
  if (reason === 'SAFETY') {
    throw new GeminiApiError('本次请求触发了安全策略拦截，请稍后重试或复制 Prompt 到网页端使用。');
  }
  if (reason === 'RECITATION') {
    throw new GeminiApiError('模型因引用限制中止了输出，请重试生成。');
  }
  if (reason === 'MAX_TOKENS') {
    throw new GeminiApiError('AI 输出达到最大长度限制且未产生正文，请重新生成点评。');
  }
  throw new GeminiApiError('AI 返回内容为空，请稍后重试。');
}

async function callGemini(
  prompt: string,
  apiKey: string,
  model: string,
  maxOutputTokens: number
): Promise<string> {
  const cleanKey = apiKey.trim();
  if (!cleanKey) {
    throw new GeminiApiError('请先在「设置」页填写你的 Google AI Studio 免费 API Key。');
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30_000);

  try {
    const url = `${GEMINI_ENDPOINT_BASE}/${encodeURIComponent(model)}:generateContent`;
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': cleanKey,
      },
      body: JSON.stringify({
        contents: [
          {
            role: 'user',
            parts: [{ text: prompt }],
          },
        ],
        generationConfig: {
          temperature: 0.65,
          maxOutputTokens,
        },
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      let apiMsg = '';
      try {
        const errJson = (await response.json()) as GeminiResponseJson;
        apiMsg = errJson.error?.message ?? '';
      } catch {
        // ignore JSON parse failure
      }

      if (response.status === 400 || response.status === 401 || response.status === 403) {
        throw new GeminiApiError(
          `API Key 无效或权限受限（${response.status}），请检查设置中的 Key 是否复制完整。`,
          response.status
        );
      }
      if (response.status === 404) {
        throw new GeminiApiError(
          `所选模型（${model}）当前不可用，请到设置页切换其他免费模型再试。`,
          response.status
        );
      }
      if (response.status === 429) {
        throw new GeminiApiError(
          '触发了免费额度速率限制（429），请稍等几十秒后再试，或先直接复制上方 Prompt 到网页版 Gemini。',
          response.status
        );
      }
      throw new GeminiApiError(
        `AI 请求失败（HTTP ${response.status}）${apiMsg ? `：${apiMsg}` : ''}`,
        response.status
      );
    }

    const data = (await response.json()) as GeminiResponseJson;
    return extractGeminiText(data);
  } catch (err) {
    if (err instanceof GeminiApiError) {
      throw err;
    }
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new GeminiApiError('请求超时（超过 30 秒），请检查当前网络环境能否连接 Google AI Studio。');
    }
    throw new GeminiApiError(
      '网络连接失败，若当前网络无法直连 Google AI Studio，可随时使用「一键复制 AI 教练提示词」。'
    );
  } finally {
    clearTimeout(timeout);
  }
}

export async function generateGeminiReview(
  prompt: string,
  apiKey: string,
  model: string
): Promise<string> {
  return callGemini(prompt, apiKey, model, 2048);
}

export async function testGeminiConnection(
  apiKey: string,
  model: string
): Promise<{ ok: boolean; message: string }> {
  try {
    await callGemini('请只回复“连接成功”四个字。', apiKey, model, 128);
    return {
      ok: true,
      message: `连接成功！模型 ${model} 可正常使用。`,
    };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : '连接测试失败，请检查网络与 Key。',
    };
  }
}
