Contributing to bREIIn
First off, thank you for considering contributing to bREIIn! It’s people like you who make the open-source community such an amazing place to learn, inspire, and create.

Our goal is to build a seamless "Digital Brain" that unifies YouTube videos, documents, and audios into a searchable, intelligent GraphRAG system.

Development Environment Setup
To ensure performance and compatibility, we recommend developing within WSL2 (Ubuntu) if you are on Windows.

Clone the repository:

Bash
git clone https://github.com/your-username/bREIIn.git
cd bREIIn
Move to Linux Filesystem:
Ensure the project is located in your Linux home directory (e.g., ~/workspace/bREIIn) and not in /mnt/c/. This prevents npm install hangs and filesystem lag.

Install Dependencies:

Frontend: cd frontend && npm install

Backend: cd backend && pip install -r requirements.txt (or use your preferred virtual env).

Local AI Setup:
We aim for 100% open-source compatibility. Please have Ollama installed to run models like Llama3 locally for entity extraction.

How Can I Contribute?
Reporting Bugs
Check the Issues tab to see if the bug has already been reported.

If not, open a new issue. Include steps to reproduce, your OS (WSL version), and any error logs from the console.

Suggesting Enhancements
We are particularly looking for help with:

New Ingestion Modules: Support for Notion, Obsidian, or Spotify.

Graph Visualization: Improving the React dashboard to make the knowledge graph interactive.

Prompt Engineering: Refining the extraction of entities and relationships for the GraphRAG.

Pull Requests (PRs)
Fork the repo and create your branch from main.

If you've added code that should be tested, add tests.

Ensure your code follows the existing style (we use Prettier/ESLint for the frontend).

Write a clear PR description: What does it fix? What does it add?

Code of Conduct
By participating in this project, you agree to abide by our Code of Conduct. Be respectful, inclusive, and collaborative.

License
By contributing, you agree that your contributions will be licensed under the MIT License (or the license you choose for the project).

Questions? Reach out via GitHub Issues or join our community discussions. Let's build a better brain together!