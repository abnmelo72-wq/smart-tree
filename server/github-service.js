const axios = require('axios');

module.exports = {
  getUserRepos: async () => {
    const response = await axios.get(
      `https://api.github.com/users/${process.env.GITHUB_USER}/repos`,
      {
        headers: { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` }
      }
    );
    return response.data;
  },

  getRepoStructure: async (repoName) => {
    const response = await axios.get(
      `https://api.github.com/repos/${process.env.GITHUB_USER}/${repoName}/git/trees/main?recursive=1`,
      {
        headers: { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` }
      }
    );
    return response.data.tree;
  }
};
