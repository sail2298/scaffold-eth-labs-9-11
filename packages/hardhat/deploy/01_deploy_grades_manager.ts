import { artifacts, deployScript } from "../rocketh/deploy.js";

export default deployScript(
  async env => {
    const { deployer } = env.namedAccounts;

    const gradesManager = await env.deploy("GradesManager", {
      account: deployer,
      artifact: artifacts.GradesManager,
      args: [],
    });

    console.log("🎓 GradesManager deployed at:", gradesManager.address);
    console.log("👩‍🏫 Teacher:", deployer);
  },
  { tags: ["GradesManager"] },
);
