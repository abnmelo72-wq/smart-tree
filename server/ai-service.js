const { OpenAI } = require('openai');

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

module.exports = {
  analyzeCode: async (content) => {
    const response = await openai.chat.completions.create({
      model: 'gpt-4',
      messages: [
        {
          role: 'system',
          content: 'You are an expert code analyzer. Provide detailed suggestions and improvements.'
        },
        {
          role: 'user',
          content: `Analyze the following code:\n\n${content}\n\nProvide suggestions:`
        }
      ]
    });
    return response.choices[0].message.content;
  }
};
