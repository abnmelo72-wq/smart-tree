require('dotenv').config();
const express = require('express');
const cors = require('cors');
const axios = require('axios');
const app = express();
const githubService = require('./github-service');
const aiService = require('./ai-service');

app.use(cors());
app.use(express.json());

// GitHub Proxy API
app.get('/api/repos', async (req, res) => {
  try {
    const repos = await githubService.getUserRepos();
    res.json(repos);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/repo/:name/structure', async (req, res) => {
  try {
    const structure = await githubService.getRepoStructure(req.params.name);
    res.json(structure);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// OpenAI Proxy API
app.post('/api/analyze', async (req, res) => {
  try {
    const { content } = req.body;
    const analysis = await aiService.analyzeCode(content);
    res.json({ analysis });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
