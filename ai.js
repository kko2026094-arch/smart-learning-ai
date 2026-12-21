
import OpenAI from "openai";

const client = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

const prompts = {
  explain: "학생의 눈높이에 맞춰 학습 내용을 쉽고 정확하게 설명해 주세요. 핵심 개념, 예시, 요약을 포함하세요.",
  quiz: "제공된 학습 자료만을 바탕으로 객관식 퀴즈 5문제를 만들어 주세요. 각 문제에 보기 4개, 정답, 해설을 포함하세요. 결과는 JSON으로 작성하세요.",
  feedback: "학생의 답변을 학습 자료와 비교해 채점하고, 정답 여부, 틀린 이유, 올바른 답, 보충 학습 내용을 알려주세요.",
  rewrite: "제공된 문서를 자연스럽고 읽기 쉽게 수정해 주세요. 원래 의미와 사실을 유지하세요.",
  summary: "제공된 학습 자료를 핵심 개념, 중요 내용, 요약 순서로 정리해 주세요.",
  chat: "학생의 질문에 친절하고 정확하게 한국어로 답변해 주세요. 학습 자료가 있다면 그 자료를 우선 활용하세요."
};

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  if (req.method !== "POST") {
    return res.status(405).json({
      error: "POST 요청만 허용됩니다."
    });
  }

  if (!process.env.OPENAI_API_KEY) {
    return res.status(500).json({
      error: "서버에 OPENAI_API_KEY가 설정되지 않았습니다."
    });
  }

  try {
    const { mode, topic = "", content = "", question = "", answer = "" } = req.body || {};

    if (!Object.hasOwn(prompts, mode)) {
      return res.status(400).json({
        error: "지원하지 않는 AI 기능입니다."
      });
    }

    if (![topic, content, question, answer].every(
      value => typeof value === "string"
    )) {
      return res.status(400).json({
        error: "입력 형식이 올바르지 않습니다."
      });
    }

    const totalLength =
      topic.length + content.length + question.length + answer.length;

    if (totalLength > 20000) {
      return res.status(413).json({
        error: "입력 내용이 너무 깁니다. 내용을 줄여 주세요."
      });
    }

    const input = [
      `학습 주제: ${topic}`,
      `학습 자료: ${content}`,
      `학생 질문: ${question}`,
      `학생 답변: ${answer}`
    ].join("\n\n");

    const response = await client.responses.create({
      model: "gpt-6.3-astra",
      instructions:
        "당신은 친절한 한국어 AI 학습 도우미입니다. " +
        "학생의 수준에 맞춰 설명하고, 자료에 없는 사실을 " +
        "자료에 있는 것처럼 꾸며내지 마세요. " +
        "모르는 내용은 모른다고 알려주세요.\n\n" +
        prompts[mode],
      input,
      max_output_tokens: 2500
    });

    return res.status(200).json({
      success: true,
      result: response.output_text
    });

  } catch (error) {
    console.error("OpenAI API error:", error);

    return res.status(500).json({
      error: "AI 응답을 처리하지 못했습니다. 잠시 후 다시 시도해 주세요."
    });
  }
}
