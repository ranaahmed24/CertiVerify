// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

contract CertificateVerifier {
    address public immutable admin;

    struct Certificate {
        bool isValid;
        string studentName;
        string courseName;
        string issueDate;
    }

    mapping(string => Certificate) private certificates;

    event CertificateIssued(
        string certId,
        string studentName,
        string courseName,
        string issueDate
    );

    constructor() {
        admin = msg.sender;
    }

    function issueCertificate(
        string calldata _certId,
        string calldata _studentName,
        string calldata _courseName,
        string calldata _issueDate
    ) external {
        require(msg.sender == admin, "Only admin can issue certificates");
        require(bytes(_certId).length > 0, "Certificate ID is required");
        require(bytes(_studentName).length > 0, "Student name is required");
        require(bytes(_courseName).length > 0, "Course name is required");
        require(bytes(_issueDate).length > 0, "Issue date is required");
        require(!certificates[_certId].isValid, "Certificate ID already exists");

        certificates[_certId] = Certificate({
            isValid: true,
            studentName: _studentName,
            courseName: _courseName,
            issueDate: _issueDate
        });

        emit CertificateIssued(
            _certId,
            _studentName,
            _courseName,
            _issueDate
        );
    }

    function verifyCertificate(
        string calldata _certId
    )
        external
        view
        returns (
            bool isValid,
            string memory studentName,
            string memory courseName,
            string memory issueDate
        )
    {
        Certificate storage certificate = certificates[_certId];
        return (
            certificate.isValid,
            certificate.studentName,
            certificate.courseName,
            certificate.issueDate
        );
    }
}
