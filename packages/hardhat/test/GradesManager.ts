import { expect } from "chai";
import { network } from "hardhat";
import type { Abi_GradesManager } from "../generated/abis/GradesManager.js";
import { loadAndExecuteDeploymentsFromFiles } from "../rocketh/environment.js";

const { provider, networkHelpers, ethers } = await network.create();

async function deployFixture() {
  const env = await loadAndExecuteDeploymentsFromFiles({ provider });
  const { address, abi } = env.get<Abi_GradesManager>("GradesManager");
  const gradesManager = await ethers.getContractAt(abi, address);
  const [teacher, student, outsider] = await ethers.getSigners();

  return { gradesManager, teacher, student, outsider };
}

describe("GradesManager", function () {
  it("sets the deployer as teacher", async function () {
    const { gradesManager, teacher } = await networkHelpers.loadFixture(deployFixture);

    expect(await gradesManager.teacher()).to.equal(teacher.address);
  });

  it("lets the teacher set and update a student's grade", async function () {
    const { gradesManager, teacher, student } = await networkHelpers.loadFixture(deployFixture);

    await expect(gradesManager.connect(teacher).setGrade(student.address, 86))
      .to.emit(gradesManager, "GradeSet")
      .withArgs(teacher.address, student.address, 86);
    expect(await gradesManager.getGrade(student.address)).to.equal(86);

    await gradesManager.connect(teacher).setGrade(student.address, 94);
    expect(await gradesManager.connect(student).getMyGrade()).to.equal(94);
  });

  it("rejects unauthorized writes and invalid values", async function () {
    const { gradesManager, student, outsider } = await networkHelpers.loadFixture(deployFixture);

    await expect(gradesManager.connect(outsider).setGrade(student.address, 75)).to.be.revertedWith("Only teacher");
    await expect(gradesManager.setGrade(ethers.ZeroAddress, 75)).to.be.revertedWith("Bad student");
    await expect(gradesManager.setGrade(student.address, 101)).to.be.revertedWith("Grade out of range");
  });
});
