#![no_std]
use soroban_sdk::{contract, contractimpl, contracttype, Address, Env, Symbol, Vec};

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct VestingVault {
    pub depositor: Address,
    pub beneficiary: Address,
    pub principal: i128,
    pub start_time: u64,
    pub duration: u64,
    pub withdrawn_amount: i128,
    pub token: Address,
}

#[contract]
pub struct StratosContract;

#[contractimpl]
impl StratosContract {
    pub fn open_vault(
        env: Env,
        depositor: Address,
        beneficiary: Address,
        token: Address,
        principal: i128,
        duration: u64,
    ) -> u64 {
        depositor.require_auth();
        if principal <= 0 {
            panic!("principal must be positive");
        }
        if duration <= 0 {
            panic!("duration must be positive");
        }

        let mut counter = env
            .storage()
            .instance()
            .get(&Symbol::new(&env, "vault_id_counter"))
            .unwrap_or(0u64);
        counter += 1;
        env.storage()
            .instance()
            .set(&Symbol::new(&env, "vault_id_counter"), &counter);

        let vault = VestingVault {
            depositor: depositor.clone(),
            beneficiary: beneficiary.clone(),
            principal,
            start_time: env.ledger().timestamp(),
            duration,
            withdrawn_amount: 0,
            token: token.clone(),
        };

        env.storage().persistent().set(&counter, &vault);

        // Index the vault ID for the depositor
        let mut depositor_vaults: Vec<u64> = env
            .storage()
            .persistent()
            .get(&(Symbol::new(&env, "depositor_to_vaults"), depositor.clone()))
            .unwrap_or(Vec::new(&env));
        depositor_vaults.push_back(counter);
        env.storage().persistent().set(
            &(Symbol::new(&env, "depositor_to_vaults"), depositor.clone()),
            &depositor_vaults,
        );

        // Index the vault ID for the beneficiary
        if depositor != beneficiary {
            let mut beneficiary_vaults: Vec<u64> = env
                .storage()
                .persistent()
                .get(&(
                    Symbol::new(&env, "beneficiary_to_vaults"),
                    beneficiary.clone(),
                ))
                .unwrap_or(Vec::new(&env));
            beneficiary_vaults.push_back(counter);
            env.storage().persistent().set(
                &(
                    Symbol::new(&env, "beneficiary_to_vaults"),
                    beneficiary.clone(),
                ),
                &beneficiary_vaults,
            );
        }

        // Perform inter-contract call to lock deposit
        let token_client = soroban_sdk::token::Client::new(&env, &token);
        token_client.transfer(&depositor, &env.current_contract_address(), &principal);

        env.events().publish(
            (
                Symbol::new(&env, "vault_opened"),
                counter,
                depositor,
                beneficiary,
            ),
            principal,
        );

        counter
    }

    pub fn get_vault(env: Env, vault_id: u64) -> VestingVault {
        env.storage()
            .persistent()
            .get(&vault_id)
            .expect("vault not found")
    }

    pub fn matured_balance(env: Env, vault_id: u64) -> i128 {
        let vault: VestingVault = env
            .storage()
            .persistent()
            .get(&vault_id)
            .expect("vault not found");
        let now = env.ledger().timestamp();
        let elapsed = now.saturating_sub(vault.start_time);

        if elapsed >= vault.duration {
            vault.principal
        } else {
            vault.principal * (elapsed as i128) / (vault.duration as i128)
        }
    }

    pub fn release_matured(env: Env, vault_id: u64) -> i128 {
        let mut vault: VestingVault = env
            .storage()
            .persistent()
            .get(&vault_id)
            .expect("vault not found");
        vault.beneficiary.require_auth();

        let matured = Self::matured_balance(env.clone(), vault_id);
        let withdrawable = matured - vault.withdrawn_amount;
        if withdrawable <= 0 {
            panic!("nothing to withdraw");
        }

        vault.withdrawn_amount += withdrawable;
        env.storage().persistent().set(&vault_id, &vault);

        // Perform inter-contract transfer to beneficiary
        let token_client = soroban_sdk::token::Client::new(&env, &vault.token);
        token_client.transfer(
            &env.current_contract_address(),
            &vault.beneficiary,
            &withdrawable,
        );

        env.events().publish(
            (
                Symbol::new(&env, "matured_withdrawn"),
                vault_id,
                vault.beneficiary.clone(),
            ),
            withdrawable,
        );

        withdrawable
    }

    pub fn terminate_vault(env: Env, vault_id: u64) {
        let vault: VestingVault = env
            .storage()
            .persistent()
            .get(&vault_id)
            .expect("vault not found");
        vault.depositor.require_auth();

        let matured = Self::matured_balance(env.clone(), vault_id);
        let to_beneficiary = matured - vault.withdrawn_amount;
        let to_depositor = vault.principal - matured;

        let token_client = soroban_sdk::token::Client::new(&env, &vault.token);

        if to_beneficiary > 0 {
            token_client.transfer(
                &env.current_contract_address(),
                &vault.beneficiary,
                &to_beneficiary,
            );
        }

        if to_depositor > 0 {
            token_client.transfer(
                &env.current_contract_address(),
                &vault.depositor,
                &to_depositor,
            );
        }

        // Cancelled vault is updated so that principal = matured and duration = elapsed
        let now = env.ledger().timestamp();
        let elapsed = now.saturating_sub(vault.start_time);
        let mut updated_vault = vault.clone();
        updated_vault.principal = matured;
        updated_vault.duration = elapsed.max(1);
        updated_vault.withdrawn_amount = matured;
        env.storage().persistent().set(&vault_id, &updated_vault);

        env.events().publish(
            (
                Symbol::new(&env, "vault_terminated"),
                vault_id,
                vault.depositor.clone(),
            ),
            to_depositor,
        );
    }

    pub fn list_user_vaults(env: Env, address: Address) -> Vec<u64> {
        let depositor_vaults: Vec<u64> = env
            .storage()
            .persistent()
            .get(&(Symbol::new(&env, "depositor_to_vaults"), address.clone()))
            .unwrap_or(Vec::new(&env));
        let beneficiary_vaults: Vec<u64> = env
            .storage()
            .persistent()
            .get(&(Symbol::new(&env, "beneficiary_to_vaults"), address.clone()))
            .unwrap_or(Vec::new(&env));

        let mut result = Vec::new(&env);
        for id in depositor_vaults.iter() {
            result.push_back(id);
        }
        for id in beneficiary_vaults.iter() {
            let mut duplicate = false;
            for r_id in result.iter() {
                if r_id == id {
                    duplicate = true;
                    break;
                }
            }
            if !duplicate {
                result.push_back(id);
            }
        }
        result
    }
}

mod test;
