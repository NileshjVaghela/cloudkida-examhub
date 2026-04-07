import { AIGenerationParams, GeneratedQuestion } from '../models';
import { BedrockRuntimeClient, InvokeModelCommand } from '@aws-sdk/client-bedrock-runtime';

const bedrockClient = new BedrockRuntimeClient({ region: process.env.AWS_REGION || 'us-east-1' });

export class AIGeneratorService {
  async generateQuestions(params: AIGenerationParams, existingQuestions: string[] = []): Promise<GeneratedQuestion[]> {
    this.validateParams(params);
    const prompt = this.buildPrompt(params, existingQuestions);
    const response = await this.callBedrock(prompt);
    const questions = this.parseResponse(response).map(q => this.validateQuestion(q));

    // Deduplicate against existing questions and within generated set
    const normalize = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
    const existingSet = new Set(existingQuestions.map(normalize));
    const seen = new Set<string>();
    return questions.filter(q => {
      const key = normalize(q.questionText);
      if (existingSet.has(key) || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  private validateParams(params: AIGenerationParams): void {
    if (!params.topic || params.topic.trim().length === 0) throw new Error('Topic is required');
    if (params.count < 1 || params.count > 10) throw new Error('Count must be between 1 and 10');
    if (!['easy', 'medium', 'hard'].includes(params.difficulty)) throw new Error('Difficulty must be easy, medium, or hard');
  }

  private buildPrompt(params: AIGenerationParams, existingQuestions: string[]): string {
    const marks = params.difficulty === 'easy' ? 5 : params.difficulty === 'medium' ? 10 : 15;
    let prompt = `Generate ${params.count} UNIQUE multiple choice questions about "${params.topic}" at ${params.difficulty} difficulty level.

IMPORTANT RULES:
- Each question MUST be different and cover a distinct aspect of the topic
- Do NOT repeat or rephrase the same question
- Do NOT generate questions that are semantically similar to each other`;

    if (existingQuestions.length > 0) {
      prompt += `\n\nThe following questions already exist in this exam. Do NOT generate anything similar:\n`;
      existingQuestions.forEach((q, i) => { prompt += `${i + 1}. ${q}\n`; });
    }

    prompt += `\n\nReturn ONLY a JSON array with this exact format, no other text:
[
  {
    "questionText": "question here",
    "options": ["option A", "option B", "option C", "option D"],
    "correctAnswerIndex": 0,
    "marks": ${marks}
  }
]

Each question must have exactly 4 options. correctAnswerIndex is 0-3.`;
    return prompt;
  }

  private async callBedrock(prompt: string): Promise<string> {
    const command = new InvokeModelCommand({
      modelId: 'amazon.nova-lite-v1:0',
      contentType: 'application/json',
      accept: 'application/json',
      body: JSON.stringify({
        messages: [{ role: 'user', content: [{ text: prompt }] }],
        inferenceConfig: { temperature: 0.8, maxTokens: 4096 },
      }),
    });

    const response = await bedrockClient.send(command);
    const body = JSON.parse(new TextDecoder().decode(response.body));
    return body.output?.message?.content?.[0]?.text || '';
  }

  private parseResponse(response: string): any[] {
    const jsonMatch = response.match(/\[[\s\S]*\]/);
    if (!jsonMatch) throw new Error('No JSON array found in AI response');
    const questions = JSON.parse(jsonMatch[0]);
    if (!Array.isArray(questions)) throw new Error('Response is not an array');
    return questions;
  }

  private validateQuestion(question: any): GeneratedQuestion {
    if (!question.questionText || typeof question.questionText !== 'string') throw new Error('Invalid question text');
    if (!Array.isArray(question.options) || question.options.length !== 4) throw new Error('Question must have exactly 4 options');
    for (const option of question.options) {
      if (!option || typeof option !== 'string' || option.trim().length === 0) throw new Error('All options must be non-empty strings');
    }
    if (typeof question.correctAnswerIndex !== 'number' || question.correctAnswerIndex < 0 || question.correctAnswerIndex > 3) throw new Error('Correct answer index must be between 0 and 3');
    if (typeof question.marks !== 'number' || question.marks <= 0) throw new Error('Marks must be a positive number');

    return {
      questionText: question.questionText,
      options: question.options as [string, string, string, string],
      correctAnswerIndex: question.correctAnswerIndex,
      marks: question.marks,
    };
  }
}

export const aiGeneratorService = new AIGeneratorService();
