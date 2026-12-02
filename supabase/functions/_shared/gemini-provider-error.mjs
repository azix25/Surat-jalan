export function safeGeminiProviderMessage(status, detail = "") {
  let parsed = {};
  try {
    parsed = JSON.parse(String(detail ?? ""));
  } catch {
    // Provider responses may be plain text; never return them directly.
  }

  const message = String(
    parsed?.error?.message || parsed?.message || detail || ""
  ).toLowerCase();

  if (status === 400 && /api.?key|key not valid|invalid.*key/.test(message)) {
    return {
      error: "API Key Gemini tidak valid. Pengelola perlu memeriksa secret GEMINI_API_KEY di Supabase.",
      status: 502,
    };
  }

  if (status === 401 || status === 403) {
    return {
      error: "Google menolak API Key. Pengelola perlu memeriksa konfigurasi Gemini di Supabase.",
      status: 502,
    };
  }

  if (status === 404) {
    return {
      error: "Model Gemini tidak ditemukan atau belum tersedia untuk konfigurasi ini.",
      status: 502,
    };
  }

  if (status === 429) {
    return {
      error: "Kuota atau batas permintaan Gemini tercapai. Tunggu kuota pulih lalu coba lagi.",
      status: 429,
    };
  }

  if (status >= 500) {
    return {
      error: "Layanan Google Gemini sedang bermasalah. Coba lagi beberapa saat.",
      status: 503,
    };
  }

  return {
    error: "Gemini menolak permintaan. Periksa instruksi dan konfigurasi lalu coba lagi.",
    status: 502,
  };
}
