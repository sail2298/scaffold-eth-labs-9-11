// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title Grades Manager
/// @notice Stores student grades while restricting updates to the deploying teacher.
contract GradesManager {
    address public immutable teacher;
    mapping(address student => uint8 grade) private grades;

    event GradeSet(address indexed teacher, address indexed student, uint8 grade);

    modifier onlyTeacher() {
        require(msg.sender == teacher, "Only teacher");
        _;
    }

    constructor() {
        teacher = msg.sender;
    }

    function getMyGrade() external view returns (uint8) {
        return grades[msg.sender];
    }

    function getGrade(address student) external view returns (uint8) {
        return grades[student];
    }

    function setGrade(address student, uint8 grade) external onlyTeacher {
        require(student != address(0), "Bad student");
        require(grade <= 100, "Grade out of range");

        grades[student] = grade;
        emit GradeSet(msg.sender, student, grade);
    }
}
