from typing import Dict
import tempfile
import git

class GithubService:
    async def get_repo_info(self, repo_url: str) -> Dict:
        try:
            # Convert HttpUrl to string and extract owner and repo name
            repo_url_str = str(repo_url)
            parts = repo_url_str.rstrip('/').split('/')
            owner = parts[-2]
            repo_name = parts[-1]
            
            # Create a temporary directory for cloning
            with tempfile.TemporaryDirectory() as temp_dir:
                # Clone the repository
                repo = git.Repo.clone_from(repo_url_str, temp_dir)
                
                return {
                    "owner": owner,
                    "name": repo_name,
                    "path": temp_dir,
                    "default_branch": repo.active_branch.name
                }
        except Exception as e:
            raise Exception(f"Failed to fetch repository: {str(e)}") 