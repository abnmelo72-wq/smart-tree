const { Configuration, OpenAIApi } = require('openai');

const config = new Configuration({
  apiKey: process.env.OPENAI_API_KEY
});
const openai = new OpenAIApi(config);

module.exports = {
  analyzeCode: async (content) => {
    const response = await openai.createChatCompletion({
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
    return response.data.choices[0].message.content;
  }
};
