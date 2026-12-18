// Ensure Ethers v6 is imported correctly from its browser global.
const { ethers } = window;

// Replace this with the deployed CertificateVerifier address.
const CONTRACT_ADDRESS = "0x28766991f186558742c8C08c6554632076Ad5099";

const CONTRACT_ABI = [
    "function admin() view returns (address)",
    "function issueCertificate(string _certId, string _studentName, string _courseName, string _issueDate) external",
    "function verifyCertificate(string _certId) view returns (bool isValid, string studentName, string courseName, string issueDate)"
];

const SEPOLIA_CHAIN_ID = 11155111n;
const ADDRESS_CONFIGURED = Boolean(ethers && ethers.isAddress(CONTRACT_ADDRESS));

let provider = null;
let signer = null;
let contractReadOnly = null;
let contractWithSigner = null;
let userAddress = null;
let isSepolia = false;
let isAdmin = false;
let currentPdfBlobUrl = null;

const connectBtn = document.getElementById("connectBtn");
const networkWarning = document.getElementById("networkWarning");
const statusBanner = document.getElementById("statusBanner");
const verifyForm = document.getElementById("verifyForm");
const searchCertIdInput = document.getElementById("searchCertId");
const resultContainer = document.getElementById("resultContainer");
const issueForm = document.getElementById("issueForm");
const submitBtn = document.getElementById("submitBtn");

window.addEventListener("DOMContentLoaded", init);
if (connectBtn) connectBtn.addEventListener("click", connectWallet);
if (verifyForm) verifyForm.addEventListener("submit", handleVerification);
if (issueForm) issueForm.addEventListener("submit", handleIssuance);

async function init() {
    if (!window.ethereum) {
        if (connectBtn) connectBtn.textContent = "Install MetaMask";
        showStatus("Install a browser wallet such as MetaMask to connect to Sepolia.", "warning");
        return;
    }

    if (!ethers) {
        showStatus("Ethers could not be loaded. Check your internet connection and reload the page.", "danger");
        if (connectBtn) connectBtn.disabled = true;
        return;
    }

    provider = new ethers.BrowserProvider(window.ethereum);
    if (ADDRESS_CONFIGURED) {
        contractReadOnly = new ethers.Contract(CONTRACT_ADDRESS, CONTRACT_ABI, provider);
    } else {
        showStatus("Set CONTRACT_ADDRESS in app.js to the deployed CertificateVerifier address.", "warning");
    }

    window.ethereum.on("accountsChanged", handleAccountsChanged);
    window.ethereum.on("chainChanged", () => window.location.reload());

    try {
        await updateNetworkState();
        const accounts = await provider.send("eth_accounts", []);
        if (accounts.length > 0) {
            await handleAccountsChanged(accounts);
        }
    } catch (error) {
        console.error("Wallet initialization failed:", error);
        showStatus("Could not initialize the wallet connection. Reload the page and try again.", "danger");
    }
}

async function connectWallet() {
    if (!provider) {
        if (window.ethereum) {
            showStatus("The wallet is still initializing. Please try again.", "warning");
        } else {
            window.open("[https://metamask.io/download/](https://metamask.io/download/)", "_blank", "noopener,noreferrer");
        }
        return;
    }

    try {
        const accounts = await provider.send("eth_requestAccounts", []);
        await handleAccountsChanged(accounts);
    } catch (error) {
        console.error("Wallet connection failed:", error);
        showStatus("Wallet connection was rejected or could not be completed.", "danger");
    }
}

async function updateNetworkState() {
    if (!provider) return;

    const network = await provider.getNetwork();
    isSepolia = network.chainId === SEPOLIA_CHAIN_ID;
    if (networkWarning) networkWarning.classList.toggle("hidden", isSepolia);
    updateIssueButton();
}

async function handleAccountsChanged(accounts) {
    if (!accounts || accounts.length === 0) {
        userAddress = null;
        signer = null;
        contractWithSigner = null;
        isAdmin = false;
        if (connectBtn) connectBtn.textContent = "Connect MetaMask";
        updateIssueButton();
        return;
    }

    try {
        userAddress = accounts[0];
        signer = await provider.getSigner(userAddress);
        await updateNetworkState();

        if (ADDRESS_CONFIGURED && isSepolia) {
            contractWithSigner = new ethers.Contract(CONTRACT_ADDRESS, CONTRACT_ABI, signer);
            const adminAddress = await contractReadOnly.admin();
            isAdmin = adminAddress.toLowerCase() === userAddress.toLowerCase();
        } else {
            contractWithSigner = null;
            isAdmin = false;
        }

        if (connectBtn) {
            connectBtn.textContent = `${userAddress.slice(0, 6)}...${userAddress.slice(-4)}`;
        }
        updateIssueButton();

        if (issueForm && isSepolia && ADDRESS_CONFIGURED && !isAdmin) {
            showStatus("This wallet is connected, but only the contract administrator can issue certificates.", "warning");
        }
    } catch (error) {
        console.error("Could not read wallet or contract state:", error);
        contractWithSigner = null;
        isAdmin = false;
        updateIssueButton();
        showStatus("Could not read the connected wallet or contract. Check the network and contract address.", "danger");
    }
}

function updateIssueButton() {
    if (!submitBtn) return;

    if (!userAddress) {
        submitBtn.disabled = true;
        submitBtn.textContent = "Connect wallet first";
    } else if (!ADDRESS_CONFIGURED) {
        submitBtn.disabled = true;
        submitBtn.textContent = "Configure contract address";
    } else if (!isSepolia) {
        submitBtn.disabled = true;
        submitBtn.textContent = "Switch to Sepolia";
    } else if (!isAdmin) {
        submitBtn.disabled = true;
        submitBtn.textContent = "Administrator only";
    } else {
        submitBtn.disabled = false;
        submitBtn.textContent = "Issue certificate";
    }
}

async function handleVerification(event) {
    event.preventDefault();
    if (!searchCertIdInput || !resultContainer) return;

    const certId = searchCertIdInput.value.trim();

    if (!certId) {
        showStatus("Enter a certificate ID to search.", "warning");
        return;
    }
    if (!provider) {
        showStatus("Install or enable MetaMask to read certificate data.", "warning");
        return;
    }
    if (!ADDRESS_CONFIGURED || !contractReadOnly) {
        showStatus("Set CONTRACT_ADDRESS in app.js to the deployed contract address first.", "warning");
        return;
    }

    try {
        const network = await provider.getNetwork();
        if (network.chainId !== SEPOLIA_CHAIN_ID) {
            await updateNetworkState();
            showStatus("Switch MetaMask to the Sepolia network before verifying certificates.", "warning");
            return;
        }

        const [isValid, studentName, courseName, issueDate] =
            await contractReadOnly.verifyCertificate(certId);

        if (currentPdfBlobUrl) {
            URL.revokeObjectURL(currentPdfBlobUrl);
            currentPdfBlobUrl = null;
        }

        resultContainer.replaceChildren();
        const card = document.createElement("div");
        card.className = `result-card ${isValid ? "success" : "danger"}`;

        const title = document.createElement("div");
        title.className = "result-title";
        title.textContent = isValid ? "Authentic certificate verified" : "Verification failed";
        card.append(title);

        if (isValid) {
            const grid = document.createElement("div");
            grid.className = "result-grid";
            addResultRow(grid, "Certificate ID:", certId);
            addResultRow(grid, "Student name:", studentName);
            addResultRow(grid, "Course name:", courseName);
            addResultRow(grid, "Issue date:", issueDate);
            card.append(grid);

            if (window.jspdf) {
                const doc = buildCertificatePDF({ certId, studentName, courseName, issueDate });
                const pdfBlob = doc.output("blob");
                currentPdfBlobUrl = URL.createObjectURL(pdfBlob);

                const previewWrap = document.createElement("div");
                previewWrap.style.marginTop = "18px";

                const iframe = document.createElement("iframe");
                iframe.src = currentPdfBlobUrl;
                iframe.title = `Certificate PDF for ${certId}`;
                iframe.style.width = "100%";
                iframe.style.height = "420px";
                iframe.style.border = "1px solid #dce2ec";
                iframe.style.borderRadius = "10px";
                iframe.style.background = "#ffffff";

                const downloadWrap = document.createElement("div");
                downloadWrap.style.marginTop = "12px";

                const downloadLink = document.createElement("a");
                downloadLink.href = currentPdfBlobUrl;
                downloadLink.download = `${certId}.pdf`;
                downloadLink.className = "button button-primary";
                downloadLink.textContent = "Download PDF Certificate";

                downloadWrap.append(downloadLink);
                previewWrap.append(iframe, downloadWrap);
                card.append(previewWrap);
            }
        } else {
            const message = document.createElement("p");
            message.textContent = `No valid certificate matching ID "${certId}" was found on the blockchain.`;
            card.append(message);
        }

        resultContainer.append(card);
        resultContainer.classList.remove("hidden");
    } catch (error) {
        console.error("Certificate verification failed:", error);
        showStatus("An error occurred during verification. Check the contract address and network.", "danger");
    }
}

function addResultRow(container, label, value) {
    const labelElement = document.createElement("span");
    labelElement.className = "result-label";
    labelElement.textContent = label;

    const valueElement = document.createElement("span");
    valueElement.textContent = value;
    container.append(labelElement, valueElement);
}

async function handleIssuance(event) {
    event.preventDefault();

    if (!contractWithSigner || !isAdmin || !isSepolia) {
        showStatus("Connect the contract administrator wallet on Sepolia before issuing a certificate.", "warning");
        return;
    }

    const certId = document.getElementById("certId").value.trim();
    const studentName = document.getElementById("studentName").value.trim();
    const courseName = document.getElementById("courseName").value.trim();
    const issueDate = document.getElementById("issueDate").value;
    if (!certId || !studentName || !courseName || !issueDate) {
        showStatus("Complete all certificate fields before submitting.", "warning");
        return;
    }

    if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = "Awaiting signature...";
    }
    showStatus("Confirm the transaction in your wallet.", "info");

    try {
        const transaction = await contractWithSigner.issueCertificate(
            certId,
            studentName,
            courseName,
            issueDate
        );

        showTransactionStatus(transaction.hash);
        await transaction.wait();

        if (window.jspdf) {
            const doc = buildCertificatePDF({ certId, studentName, courseName, issueDate });
            doc.save(`${certId}.pdf`);
            showStatus(`Certificate ${certId} was stored on Sepolia and downloaded as a PDF.`, "success");
        } else {
            showStatus(`Certificate ${certId} was successfully stored on Sepolia.`, "success");
        }

        if (issueForm) issueForm.reset();
    } catch (error) {
        console.error("Certificate issuance failed:", error);
        showStatus(getTransactionErrorMessage(error), "danger");
    } finally {
        updateIssueButton();
    }
}

function buildCertificatePDF({ certId, studentName, courseName, issueDate }) {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });

    // Outer & inner decorative borders
    doc.setDrawColor(76, 94, 232); // matches --primary
    doc.setLineWidth(3);
    doc.rect(10, 10, 277, 190);
    doc.setLineWidth(0.7);
    doc.rect(15, 15, 267, 180);

    // Header
    doc.setFont("helvetica", "bold");
    doc.setFontSize(14);
    doc.setTextColor(76, 94, 232);
    doc.text("CERTIVERIFY BLOCKCHAIN REGISTRY", 148.5, 42, { align: "center" });

    doc.setFontSize(34);
    doc.setTextColor(23, 32, 51);
    doc.text("Certificate of Completion", 148.5, 62, { align: "center" });

    // Body
    doc.setFont("helvetica", "normal");
    doc.setFontSize(14);
    doc.setTextColor(101, 113, 135);
    doc.text("This certifies that", 148.5, 86, { align: "center" });

    doc.setFont("helvetica", "bold");
    doc.setFontSize(28);
    doc.setTextColor(23, 32, 51);
    doc.text(studentName, 148.5, 104, { align: "center" });

    doc.setFont("helvetica", "normal");
    doc.setFontSize(14);
    doc.setTextColor(101, 113, 135);
    doc.text("has successfully completed the program", 148.5, 122, { align: "center" });

    doc.setFont("helvetica", "bold");
    doc.setFontSize(20);
    doc.setTextColor(76, 94, 232);
    doc.text(courseName, 148.5, 136, { align: "center" });

    // Footer metadata
    doc.setFont("helvetica", "normal");
    doc.setFontSize(12);
    doc.setTextColor(48, 59, 80);
    doc.text(`Certificate ID: ${certId}`, 35, 168);
    doc.text(`Issue Date: ${issueDate}`, 262, 168, { align: "right" });

    doc.setFontSize(9);
    doc.setTextColor(125, 135, 153);
    doc.text(
        `Verified on Ethereum Sepolia Testnet | Contract: ${CONTRACT_ADDRESS}`,
        148.5,
        184,
        { align: "center" }
    );

    return doc;
}

function showTransactionStatus(hash) {
    if (!statusBanner) return;

    statusBanner.className = "banner banner-info";
    statusBanner.replaceChildren();

    const message = document.createTextNode("Transaction submitted: ");
    const link = document.createElement("a");
    link.href = `[https://sepolia.etherscan.io/tx/$](https://sepolia.etherscan.io/tx/$){encodeURIComponent(hash)}`;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = `${hash.slice(0, 16)}...`;
    const trailingText = document.createTextNode(". Waiting for confirmation...");
    statusBanner.append(message, link, trailingText);
    statusBanner.classList.remove("hidden");
}

function getTransactionErrorMessage(error) {
    if (error?.code === "ACTION_REJECTED" || error?.message?.toLowerCase().includes("user rejected")) {
        return "Transaction signature was rejected in the wallet.";
    }
    if (error?.reason) {
        return `Transaction reverted: ${error.reason}`;
    }
    if (error?.shortMessage) {
        return error.shortMessage;
    }
    return "The transaction failed. Check the wallet, network, and contract details.";
}

function showStatus(message, type) {
    if (!statusBanner) return;

    statusBanner.className = `banner banner-${type}`;
    statusBanner.textContent = message;
    statusBanner.classList.remove("hidden");
}
