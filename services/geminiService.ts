
import { GoogleGenAI, GenerateContentResponse } from "@google/genai";

const API_KEY = process.env.API_KEY || "";

export const editImage = async (
  mainBase64: string, 
  prompt: string, 
  donorBase64: string | null = null
): Promise<string> => {
  const ai = new GoogleGenAI({ apiKey: API_KEY });
  
  const extractData = (dataUrl: string) => {
    const match = dataUrl.match(/^data:(image\/[a-zA-Z]+);base64,(.+)$/);
    if (!match) throw new Error("Invalid image format");
    return { mimeType: match[1], data: match[2] };
  };

  const mainImage = extractData(mainBase64);
  const parts: any[] = [
    {
      inlineData: {
        data: mainImage.data,
        mimeType: mainImage.mimeType,
      },
    }
  ];

  let systemContext = "";

  if (donorBase64) {
    const donorImage = extractData(donorBase64);
    parts.push({
      inlineData: {
        data: donorImage.data,
        mimeType: donorImage.mimeType,
      },
    });
    systemContext += " Use the second image as a visual reference or 'donor' for style, details, or objects to be integrated into the first image.";
  }

  parts.push({ text: `${prompt}\n\n${systemContext}` });

  const response: GenerateContentResponse = await ai.models.generateContent({
    model: 'gemini-2.5-flash-image',
    contents: { parts },
  });

  if (!response.candidates || response.candidates.length === 0) {
    throw new Error("No response from AI model");
  }

  for (const part of response.candidates[0].content.parts) {
    if (part.inlineData) {
      return `data:image/png;base64,${part.inlineData.data}`;
    }
  }

  throw new Error("The AI did not return an edited image part.");
};
