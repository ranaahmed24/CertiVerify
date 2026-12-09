# Decentralized Academic Certificate Verification System

A blockchain-based certificate issuance and verification web application built on Ethereum (Sepolia Testnet). This system eliminates certificate forgery and removes the reliance on centralized databases by storing immutable academic records on a Solidity smart contract.

---

## Features

- **Tamper-Proof Record Storage:** Certificates are permanently recorded on the Ethereum Sepolia blockchain and cannot be modified or deleted once issued.
- **Role-Based Access Control:** Only the designated University Admin wallet (the contract deployer) can issue new certificates via the `onlyAdmin` modifier.
- **Duplicate Prevention:** The smart contract automatically rejects attempts to issue a certificate using an already registered Certificate ID.
- **Instant Public Verification:** Employers, institutions, and verifiers can validate any Certificate ID in seconds with zero gas fees.
- **Zero-Backend Architecture:** Runs entirely as a static frontend communicating directly with the Ethereum blockchain via Ethers.js and MetaMask.

---

## Tech Stack

- **Smart Contract:** Solidity (`^0.8.19`)
- **Blockchain Network:** Ethereum Sepolia Testnet
- **Web3 Integration:** Ethers.js v6 & MetaMask
- **Frontend:** HTML5, CSS3, Vanilla JavaScript
- **Development & Deployment:** Remix IDE, VS Code

---

## Project Structure

```text
├── CertificateVerifier.sol   # Solidity smart contract for issuing and verifying certificates
├── index.html                # Main user interface (Admin Issuance & Public Verification)
├── style.css                 # Styling and responsive layout
├── app.js                    # Ethers.js blockchain connection and UI event handlers
└── README.md                 # Project documentation
```

---

## Prerequisites

- A Chromium-based browser (Chrome, Brave, Edge) or Firefox with the **[MetaMask](https://metamask.io/)** extension installed.
- A MetaMask wallet switched to the **Sepolia Testnet** funded with test ETH from a Sepolia faucet (e.g., Google Cloud Web3 Faucet or Alchemy Faucet).
- A local web server to host the frontend (such as the **Live Server** extension in VS Code, Python, Node.js, or PowerShell).

---

## Setup & Deployment

### 1. Deploy the Smart Contract (One-Time Setup)
1. Open [Remix IDE](https://remix.ethereum.org/) and create a file named `CertificateVerifier.sol`.
2. Paste the contents of `CertificateVerifier.sol` into the editor and compile it using Solidity compiler `0.8.19` or higher.
3. Navigate to the **Deploy & Run Transactions** tab.
4. Set **Environment** to **Browser Extension → Sepolia Testnet - MetaMask** and connect your wallet.
5. Click **Deploy** and confirm the transaction in MetaMask.
6. Copy the deployed contract address from the **Deployed Contracts** section.

### 2. Connect the Frontend
1. Open `app.js` in your code editor.
2. Replace the placeholder value on line 5 with your deployed contract address:
   ```javascript
   const CONTRACT_ADDRESS = "0xYourDeployedContractAddressHere";
   ```
3. Save the file.

### 3. Run Locally
MetaMask requires an `http://localhost` origin and will not inject into pages opened directly via `file://`. Start a local server using any of the following options:

- **VS Code Live Server:** Right-click `index.html` and select **Open with Live Server**.
- **Python:**
  ```bash
  python -m http.server 5500
  ```
- **Node.js:**
  ```bash
  npx serve .
  ```
- **PowerShell (Windows Built-in):**
  ```powershell
  $listener = New-Object System.Net.HttpListener; $listener.Prefixes.Add("http://localhost:5500/"); $listener.Start(); Write-Host "Serving at http://localhost:5500/"; while ($listener.IsListening) { $ctx = $listener.GetContext(); $path = $ctx.Request.Url.LocalPath.TrimStart('/'); if ($path -eq '') { $path = 'index.html' }; if (Test-Path $path) { $bytes = [System.IO.File]::ReadAllBytes((Resolve-Path $path)); $ctx.Response.ContentType = switch ([System.IO.Path]::GetExtension($path)) { '.html' {'text/html'} '.css' {'text/css'} '.js' {'application/javascript'} default {'application/octet-stream'} }; $ctx.Response.OutputStream.Write($bytes, 0, $bytes.Length) } else { $ctx.Response.StatusCode = 404 }; $ctx.Response.Close() }
  ```

Open `http://localhost:5500` (or the port shown in your terminal) in your browser.

---

## Usage

### Issuing a Certificate (Admin Only)
1. Click **Connect MetaMask** and connect using the **same wallet address** that deployed the smart contract.
2. Fill in the **Issue Certificate** form:
   - **Certificate ID** (e.g., `CERT-001`)
   - **Student Name**
   - **Course Name**
   - **Issue Date**
3. Click **Issue Certificate** and confirm the gas fee in MetaMask.
4. Wait ~10–15 seconds for the transaction to be mined on Sepolia.

### Verifying a Certificate (Public)
1. Navigate to the **Verify Certificate** section.
2. Enter a Certificate ID (e.g., `CERT-001`) and click **Verify**.
3. If valid, the student's name, course name, and issue date will be displayed. If the ID does not exist on-chain, a verification failure alert will appear.

---

## Smart Contract Overview

| Function | Access | Type | Description |
| :--- | :--- | :--- | :--- |
| `issueCertificate(certId, studentName, courseName, issueDate)` | `onlyAdmin` | Write (Gas required) | Stores a new certificate on-chain and emits a `CertificateIssued` event. |
| `verifyCertificate(certId)` | `public` | Read (`view`, Free) | Returns `(isValid, studentName, courseName, issueDate)` for a given ID. |
| `admin()` | `public` | Read (`view`, Free) | Returns the Ethereum address of the authorized university admin. |