# 💎 Stratos Vaults — Stellar Soroban Asset Streams

<div align="center">

[![CI](https://github.com/mehtarohan5757/stellarorg/actions/workflows/ci.yml/badge.svg)](https://github.com/mehtarohan5757/stellarorg/actions/workflows/ci.yml)
[![Stellar Testnet](https://img.shields.io/badge/Stellar-Testnet-7B61FF?logo=stellar&logoColor=white)](https://stellar.org)
[![Soroban](https://img.shields.io/badge/Soroban-SDK%20v25-FF5A00?logo=rust&logoColor=white)](https://soroban.stellar.org)
[![Next.js](https://img.shields.io/badge/Next.js-14-black?logo=next.js)](https://nextjs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![License: MIT](https://img.shields.io/badge/License-MIT-22C55E.svg)](LICENSE)

**Stratos Vaults** is a decentralized payment streaming and linear vesting protocol built on the Stellar network using Soroban smart contracts. It enables accounts to lock up a principal of Stratos Vesting Tokens (SVT) and stream them continuously and linearly to a beneficiary over a designated duration.

</div>

---

## 📋 Table of Contents

- [📖 Project Description](#-project-description)
- [🏗️ Architecture](#-architecture)
- [🛠️ Tech Stack](#-tech-stack)
- [📜 Smart Contracts (Testnet)](#-smart-contracts-testnet)
- [⛓️ Inter-Contract Calls](#%EF%B8%8F-inter-contract-calls)
- [🔑 Wallet Connection (Connect / Disconnect)](#-wallet-connection-connect--disconnect)
- [📊 Balance & Vesting Mechanics](#-balance--vesting-mechanics)
- [⚠️ Error Handling](#%EF%B8%8F-error-handling)
- [📸 Screenshots](#-screenshots)
- [🚀 Setup Instructions](#-setup-instructions)
- [🧪 Testing](#-testing)
- [📝 Commit History Summary](#-commit-history-summary)
- [📄 License](#-license)

---

## 📖 Project Description

Stratos Vaults implements **continuous linear vesting** (Target Spec A) on-chain. Rather than relying on lump-sum payouts or manual releases, the protocol calculates matured tokens dynamically on every ledger timestamp:

$$\text{matured\_balance} = \text{principal} \times \frac{\min(\text{elapsed\_time}, \text{duration})}{\text{duration}}$$

Key features include:
1. **Continuous Linear Claiming**: Beneficiaries can claim matured tokens at any time, which automatically updates the vault's claim state.
2. **Early Termination Safeguards**: Depositors can terminate unvested streams. When terminated, the matured portion is instantly dispatched to the beneficiary, and the remaining unvested principal is returned to the depositor.
3. **Multi-Wallet Onboarding**: Dynamically connects Freighter or other supported Stellar wallets via StellarWalletsKit.
4. **Real-time Live Tickers**: Smooth high-frequency ticker updates client-side based on clock offsets.
5. **High-End Fintech Minimalist UI**: Built using an original, clean, light-mode Fintech aesthetic with subtle rounded cards, thin hairline borders, and soft shadows.

---

## 🏗️ Architecture

```mermaid
graph TD
    classDef contract fill:#e0e7ff,stroke:#4f46e5,stroke-width:1.5px;
    classDef wallet fill:#f3f4f6,stroke:#9ca3af,stroke-width:1.5px;
    
    User((User Account)) -->|Interacts| UI[Next.js Fintech Interface]
    UI -->|Triggers| SWK[StellarWalletsKit / Freighter]:::wallet
    
    subgraph Soroban Smart Contracts
        Stratos[StratosContract]:::contract
        SVT[SVT Token Contract]:::contract
    end

    SWK -->|Invokes open_vault| Stratos
    SWK -->|Invokes release_matured| Stratos
    SWK -->|Invokes terminate_vault| Stratos
    
    Stratos -->|Cross-Contract: transfer| SVT
    SVT -.->|Updates Balances| Stratos
```

The system comprises two modular smart contracts:
- **`SVT Token Contract`**: A custom asset token implementation managing the standard asset minting and transfer routines.
- **`StratosContract`**: The vesting custodian that holds the principal and manages calculations, releases, and terminations.

---

## 🛠️ Tech Stack

- **Contracts**: Rust, Soroban SDK (v25)
- **Frontend**: Next.js 14 (App Router), TypeScript, Tailwind CSS
- **Wallet Link**: `@creit.tech/stellar-wallets-kit` (StellarWalletsKit)
- **Animation & Icons**: Lucide React
- **Hosting / CI**: Cloudflare Workers, GitHub Actions

---

## 📜 Smart Contracts (Testnet)

| Contract | Address | Stellar Expert |
|---------|---------|---------------|
| **Token Contract** (`SVT`) | `CCEKQUG2J37NH6EM6VBFGN5KBAIPBSRTFU5Q7UVMMJXVBM7P3T23O67R` | [View on Stellar Expert ↗](https://stellar.expert/explorer/testnet/contract/CCEKQUG2J37NH6EM6VBFGN5KBAIPBSRTFU5Q7UVMMJXVBM7P3T23O67R) |
| **Stratos Contract** | `CCP65ERUSMNI25ZOO7P6C4HG4FVIJBMCPZPZW7AQGQA6653EOLETMJBG` | [View on Stellar Expert ↗](https://stellar.expert/explorer/testnet/contract/CCP65ERUSMNI25ZOO7P6C4HG4FVIJBMCPZPZW7AQGQA6653EOLETMJBG) |

### Contract Environment Config

```env
NEXT_PUBLIC_TOKEN_CONTRACT_ADDRESS=CCEKQUG2J37NH6EM6VBFGN5KBAIPBSRTFU5Q7UVMMJXVBM7P3T23O67R
NEXT_PUBLIC_STREAM_CONTRACT_ADDRESS=CCP65ERUSMNI25ZOO7P6C4HG4FVIJBMCPZPZW7AQGQA6653EOLETMJBG
NEXT_PUBLIC_STELLAR_NETWORK=testnet
NEXT_PUBLIC_STELLAR_RPC_URL=https://soroban-testnet.stellar.org:443
```

---

## ⛓️ Inter-Contract Calls

This project implements genuine **cross-contract calls** using Soroban's typed contract clients. The Stratos contract invokes the SVT Token contract directly on-chain.

### How It Works

#### 1. During `open_vault` — locking the deposit into the vault
When a depositor initiates a vesting vault, the Stratos contract invokes the token contract's `transfer` method to pull the specified principal from the depositor into its own contract custody.

```rust
// In contracts/vault/src/lib.rs -> open_vault()
let token_client = soroban_sdk::token::Client::new(&env, &token);
token_client.transfer(&depositor, &env.current_contract_address(), &principal);
```

#### 2. During `release_matured` — releasing vested tokens to beneficiary
When a beneficiary claims matured tokens, the Stratos contract computes the claimable amount and calls the token contract's `transfer` method to push the assets to the beneficiary.

```rust
// In contracts/vault/src/lib.rs -> release_matured()
let token_client = soroban_sdk::token::Client::new(&env, &vault.token);
token_client.transfer(
    &env.current_contract_address(),
    &vault.beneficiary,
    &withdrawable,
);
```

#### 3. During `terminate_vault` — settling remaining funds
When a depositor terminates a vault, the Stratos contract divides the remaining funds: the matured portion goes to the beneficiary, and the unvested remainder is returned to the depositor.

```rust
// In contracts/vault/src/lib.rs -> terminate_vault()
if to_beneficiary > 0 {
    token_client.transfer(&env.current_contract_address(), &vault.beneficiary, &to_beneficiary);
}
if to_depositor > 0 {
    token_client.transfer(&env.current_contract_address(), &vault.depositor, &to_depositor);
}
```

### Transaction Hash Evidence

| Action | Transaction Hash | Stellar Expert |
|--------|----------------|---------------|
| `open_vault` (locks SVT) | `1254a65133f37a5c153e17e995ebddfac658b776b05100c7b99d39baa2d2ab06` | [View ↗](https://stellar.expert/explorer/testnet/tx/1254a65133f37a5c153e17e995ebddfac658b776b05100c7b99d39baa2d2ab06) |
| `release_matured` (transfers SVT) | `6c2b029f2c6e926bf3683ac6ce2aca217081e2543782722b62694a97bb719fc3` | [View ↗](https://stellar.expert/explorer/testnet/tx/6c2b029f2c6e926bf3683ac6ce2aca217081e2543782722b62694a97bb719fc3) |

---

## 🔑 Wallet Connection (Connect / Disconnect)

Stratos Vaults integrates `@creit.tech/stellar-wallets-kit` to handle Freighter wallet onboarding.
- **Connection**: Connects to Freighter testnet, imports user public address, and queries the ledger for SVT token balances.
- **Disconnection**: Resets state variables and securely signs off the session.

---

## 📊 Balance & Vesting Mechanics

- **Balance Fetching**: Real-time balance queries using standard simulated invocations to fetch `SVT` token balances.
- **Continuous Vesting Ticker**: Client-side polling runs at 50ms intervals using local system clocks relative to the vault's `start_time` and `duration` to display real-time, incrementing decimal balances.

---

## ⚠️ Error Handling

The frontend catches and displays clear error states:
1. **Wallet Not Installed / Not Found**: Warns the user to download the Freighter extension.
2. **User Rejected Signature**: Catches signature cancellation events gracefully.
3. **Insufficient Balance**: Validates user inputs against available SVT balances before broadcasting transactions.

---

## 📸 Screenshots

### Wallet Connection Modal (StellarWalletsKit)
![Wallet Modal](screenshots/wallet_modal.png)

### User Dashboard — Open Vault & Active Vaults
![Dashboard](screenshots/dashboard.png)

### Vault Card — Real-Time Ticker & Claims
![Vault Card](screenshots/vault_card.png)

### Mobile (Responsive) View
![Mobile Responsive](screenshots/mobile_view.png)

### CI/CD Pipeline Build (Passing)
![CI Run](screenshots/ci_passing.png)

### Test Output (15 passing tests)
![Test Output](screenshots/test_output.png)

---

## 🚀 Setup Instructions

### Prerequisites
- [Rust](https://rustup.rs/) (stable)
- [Node.js](https://nodejs.org/) (v20+)
- [Stellar CLI](https://developers.stellar.org/docs/tools/developer-tools/cli/install-cli)

### 1. Clone & Install
```bash
git clone https://github.com/mehtarohan5757/stellarorg.git
cd stellarorg

# Install frontend dependencies
cd frontend && npm install && cd ..
```

### 2. Configure Environment Variables
Create a `frontend/.env` file:
```env
NEXT_PUBLIC_TOKEN_CONTRACT_ADDRESS=CCEKQUG2J37NH6EM6VBFGN5KBAIPBSRTFU5Q7UVMMJXVBM7P3T23O67R
NEXT_PUBLIC_STREAM_CONTRACT_ADDRESS=CCP65ERUSMNI25ZOO7P6C4HG4FVIJBMCPZPZW7AQGQA6653EOLETMJBG
NEXT_PUBLIC_STELLAR_NETWORK=testnet
NEXT_PUBLIC_STELLAR_RPC_URL=https://soroban-testnet.stellar.org:443
```

### 3. Run Frontend Locally
```bash
cd frontend
npm run dev
```

---

## 🧪 Testing

The repository contains 15 unit tests across the workspace testing both standard token metadata functions, minting, transfers, and complex linear vesting math (vault opening, continuous maturation, releases, and terminations).

### Run All Tests
```bash
# From the repo root
cargo test --workspace
```

---

## 📝 Commit History Summary

This repository is built incrementally following strict development workflows. Below is the commit footprint:

1. `chore: project scaffold and architectural layout routing`
2. `feat: implement customized core contract module layers`
3. `test: compile functional contract testing suite matrix (5+ tests)`
4. `feat: integrate wallet authorization workflows via Freighter / StellarWalletsKit`
5. `feat: implement tailored core feature interactive dashboard UI`
6. `feat: configure dedicated client state handling and live ticker polling`
7. `feat: build robust system error boundary components and loading fallbacks`
8. `feat: optimize mobile responsive layouts and breakpoint adaptations`
9. `ci: establish automated continuous integration workflows`
10. `docs: populate canonical README matching verification guidelines`

---

## 📄 License

This project is licensed under the **MIT License**.
