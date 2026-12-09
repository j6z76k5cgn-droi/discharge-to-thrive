/**
 * MIDAD — يدوي فقط: فحص اتصال Google Gemini بالمفتاح الموجود.
 *
 * التشغيل يدويًا فقط:  bun scripts/test-gemini-manual.ts
 * لا يُنفَّذ تلقائيًا: لا يدخل في اختبارات vitest (لا يطابق *.test.ts)،
 * ولا يُستورَد من أي ملف في src/، ولا يُنشَر مع التطبيق.
 *
 * القيود المطبَّقة هنا:
 *  - نموذج واحد: gemini-3.5-flash-lite (بدون تجربة نماذج بديلة).
 *  - طلب شبكي واحد فقط عند التشغيل، وبدون أي إعادة محاولة.
 *  - يتوقف فورًا إذا لم يوجد المفتاح أو رُفض أو لم يتوفر النموذج أو انتهت الحصة.
 *  - لا يطبع المفتاح ولا أي جزء منه، ولا يطبع الاستجابة الخام.
 *  - بيانات تركيبية فقط، ولا تشخيص ولا وصف دوائي ولا قرار سريري.
 */

const MODEL = "gemini-3.5-flash-lite";
const ENDPOINT = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`;
const KEY_NAME = "GEMINI_API_KEY";
const ONE_ATTEMPT_TIMEOUT_MS = 15_000;

// نصوص تركيبية بالكامل: لا اسم مريض، لا رقم ملف، لا قراءة حقيقية.
const SYNTHETIC_PROMPT = [
  "هذه بيانات تركيبية اختبارية تمامًا، لا تمثل أي مريض حقيقي.",
  "مُراجع تجريبي: الألم 7/10 في اليوم الرابع بعد أن كان 4/10 في اليوم الأول.",
  "الحرارة 38.4°م. الالتزام الدوائي 50% بسبب تفويت جرعتين.",
  "أعراض مُبلَّغ عنها: جرح متورم، غثيان.",
  "اكتب ملخصًا واقعيًا من سطرين يصف هذه التغيّرات فقط.",
  "ممنوع: التشخيص، أو وصف دواء، أو تغيير جرعة، أو أي قرار سريري.",
].join(" ");

function stop(label: string, code = 1): never {
  console.log(`GEMINI_TEST: ${label}`);
  process.exit(code);
}

function invokedDirectly(): boolean {
  const entry = process.argv[1] ?? "";
  return entry.replace(/\\/g, "/").endsWith("scripts/test-gemini-manual.ts");
}

async function main() {
  const key = process.env[KEY_NAME];
  if (!key || key.trim().length === 0) stop("KEY_MISSING");

  let res: Response;
  try {
    res = await fetch(ENDPOINT, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-goog-api-key": key,
      },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: SYNTHETIC_PROMPT }] }],
        generationConfig: { temperature: 0, maxOutputTokens: 120 },
      }),
      signal: AbortSignal.timeout(ONE_ATTEMPT_TIMEOUT_MS),
    });
  } catch {
    // لا طباعة للتفاصيل: قد تكشف عنوان الطلب أو جزءًا من إعدادات البيئة.
    stop("NETWORK_UNAVAILABLE");
  }

  // تصنيف الحالة بأسماء ثابتة فقط — بدون طباعة جسم الاستجابة.
  if (res.status === 401 || res.status === 403) stop("KEY_REJECTED");
  if (res.status === 404) stop("MODEL_NOT_AVAILABLE");
  if (res.status === 429) stop("QUOTA_OR_RATE_LIMIT");
  if (res.status === 400) stop("REQUEST_REJECTED");
  if (!res.ok) stop(`UNEXPECTED_STATUS_${res.status}`);

  let text = "";
  try {
    const body = (await res.json()) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
    };
    text = body.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
  } catch {
    stop("UNREADABLE_RESPONSE");
  }

  if (text.trim().length === 0) stop("EMPTY_CANDIDATE");

  // لا نطبع النص: فقط دليل أن الاتصال والنموذج يعملان.
  console.log(`GEMINI_TEST: CONNECTIVITY_OK model=${MODEL} chars=${text.trim().length}`);
  process.exit(0);
}

if (invokedDirectly()) {
  await main();
}
