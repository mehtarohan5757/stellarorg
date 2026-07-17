#![cfg(test)]

use super::*;
use soroban_sdk::{
    testutils::{Address as _, AuthorizedFunction, Ledger},
    Address, Env,
};
use token::{TokenContract, TokenContractClient};

fn setup_test_env(
    env: &Env,
) -> (
    Address,
    Address,
    Address,
    StratosContractClient<'static>,
    TokenContractClient<'static>,
) {
    env.mock_all_auths();

    // Register token contract
    let admin = Address::generate(env);
    let token_id = env.register_contract(None, TokenContract);
    let token_client = TokenContractClient::new(env, &token_id);
    token_client.initialize(&admin);

    // Register Stratos contract
    let vault_contract_id = env.register_contract(None, StratosContract);
    let vault_client = StratosContractClient::new(env, &vault_contract_id);

    let depositor = Address::generate(env);
    let beneficiary = Address::generate(env);

    // Mint tokens to depositor
    token_client.mint(&depositor, &1000);

    (depositor, beneficiary, token_id, vault_client, token_client)
}

#[test]
fn test_open_vault_locks_principal() {
    let env = Env::default();
    let (depositor, beneficiary, token_id, vault_client, token_client) = setup_test_env(&env);

    env.ledger().set_timestamp(100);
    let vault_id = vault_client.open_vault(&depositor, &beneficiary, &token_id, &100, &10);

    assert_eq!(vault_id, 1);
    assert_eq!(token_client.balance(&depositor), 900);
    assert_eq!(token_client.balance(&vault_client.address), 100);

    let vault = vault_client.get_vault(&1);
    assert_eq!(vault.depositor, depositor);
    assert_eq!(vault.beneficiary, beneficiary);
    assert_eq!(vault.principal, 100);
    assert_eq!(vault.start_time, 100);
    assert_eq!(vault.duration, 10);
    assert_eq!(vault.withdrawn_amount, 0);
    assert_eq!(vault.token, token_id);
}

#[test]
fn test_matured_balance_calculation() {
    let env = Env::default();
    let (depositor, beneficiary, token_id, vault_client, _) = setup_test_env(&env);

    env.ledger().set_timestamp(100);
    vault_client.open_vault(&depositor, &beneficiary, &token_id, &100, &10);

    // matured_balance returns 0 at t=0
    assert_eq!(vault_client.matured_balance(&1), 0);

    // matured_balance returns ~50% at t=duration/2 (t = 105)
    env.ledger().set_timestamp(105);
    assert_eq!(vault_client.matured_balance(&1), 50);

    // matured_balance returns 100% at t>=duration (t = 110)
    env.ledger().set_timestamp(110);
    assert_eq!(vault_client.matured_balance(&1), 100);

    // matured_balance returns 100% at t = 115 (past duration)
    env.ledger().set_timestamp(115);
    assert_eq!(vault_client.matured_balance(&1), 100);
}

#[test]
fn test_release_matured_transfers_correct_amount() {
    let env = Env::default();
    let (depositor, beneficiary, token_id, vault_client, token_client) = setup_test_env(&env);

    env.ledger().set_timestamp(100);
    vault_client.open_vault(&depositor, &beneficiary, &token_id, &100, &10);

    // Move to 50% vesting
    env.ledger().set_timestamp(105);

    // withdraw correctly transfers vested-and-not-yet-withdrawn amount
    let released = vault_client.release_matured(&1);
    assert_eq!(released, 50);

    // Check balances
    assert_eq!(token_client.balance(&beneficiary), 50);
    assert_eq!(token_client.balance(&vault_client.address), 50);

    // Move to 100% vesting
    env.ledger().set_timestamp(110);
    let released_again = vault_client.release_matured(&1);
    assert_eq!(released_again, 50);
    assert_eq!(token_client.balance(&beneficiary), 100);
    assert_eq!(token_client.balance(&vault_client.address), 0);
}

#[test]
fn test_release_requires_beneficiary_auth() {
    let env = Env::default();
    let (depositor, beneficiary, token_id, vault_client, _) = setup_test_env(&env);

    env.ledger().set_timestamp(100);
    vault_client.open_vault(&depositor, &beneficiary, &token_id, &100, &10);

    env.ledger().set_timestamp(105);

    // Call release_matured. Because mock_all_auths is on, it succeeds, but we will assert
    // that the beneficiary's authorization was required.
    vault_client.release_matured(&1);

    let auths = env.auths();
    assert_eq!(auths.len(), 1);
    let (auth_address, invocation) = &auths[0];
    assert_eq!(auth_address, &beneficiary);

    match &invocation.function {
        AuthorizedFunction::Contract((address, name, _args)) => {
            assert_eq!(address, &vault_client.address);
            assert_eq!(name, &soroban_sdk::Symbol::new(&env, "release_matured"));
        }
        _ => panic!("unexpected auth function"),
    }
}

#[test]
#[should_panic]
fn test_open_vault_fails_for_zero_principal() {
    let env = Env::default();
    let (depositor, beneficiary, token_id, vault_client, _) = setup_test_env(&env);

    vault_client.open_vault(&depositor, &beneficiary, &token_id, &0, &10);
}

#[test]
#[should_panic]
fn test_open_vault_fails_for_zero_duration() {
    let env = Env::default();
    let (depositor, beneficiary, token_id, vault_client, _) = setup_test_env(&env);

    vault_client.open_vault(&depositor, &beneficiary, &token_id, &100, &0);
}

#[test]
fn test_terminate_vault() {
    let env = Env::default();
    let (depositor, beneficiary, token_id, vault_client, token_client) = setup_test_env(&env);

    env.ledger().set_timestamp(100);
    vault_client.open_vault(&depositor, &beneficiary, &token_id, &100, &10);

    // Cancel at t=5 (50% vested)
    env.ledger().set_timestamp(105);
    vault_client.terminate_vault(&1);

    // Vested (50) should go to beneficiary, remainder (50) should go back to depositor.
    assert_eq!(token_client.balance(&depositor), 950);
    assert_eq!(token_client.balance(&beneficiary), 50);
    assert_eq!(token_client.balance(&vault_client.address), 0);

    // Verify vault state has been updated
    let vault = vault_client.get_vault(&1);
    assert_eq!(vault.principal, 50);
    assert_eq!(vault.duration, 5);
    assert_eq!(vault.withdrawn_amount, 50);
}

#[test]
fn test_list_vaults_for_depositor_and_beneficiary() {
    let env = Env::default();
    let (depositor, beneficiary, token_id, vault_client, _) = setup_test_env(&env);
    let other_beneficiary = Address::generate(&env);

    vault_client.open_vault(&depositor, &beneficiary, &token_id, &100, &10);
    vault_client.open_vault(&depositor, &other_beneficiary, &token_id, &100, &10);

    assert_eq!(
        vault_client.list_user_vaults(&depositor),
        Vec::from_array(&env, [1, 2])
    );
    assert_eq!(
        vault_client.list_user_vaults(&beneficiary),
        Vec::from_array(&env, [1])
    );
    assert_eq!(
        vault_client.list_user_vaults(&other_beneficiary),
        Vec::from_array(&env, [2])
    );
}

#[test]
fn test_partial_withdrawals_only_transfer_newly_vested_amount() {
    let env = Env::default();
    let (depositor, beneficiary, token_id, vault_client, token_client) = setup_test_env(&env);

    env.ledger().set_timestamp(100);
    vault_client.open_vault(&depositor, &beneficiary, &token_id, &100, &10);

    env.ledger().set_timestamp(103);
    assert_eq!(vault_client.release_matured(&1), 30);

    env.ledger().set_timestamp(107);
    assert_eq!(vault_client.release_matured(&1), 40);
    assert_eq!(token_client.balance(&beneficiary), 70);
    assert_eq!(vault_client.get_vault(&1).withdrawn_amount, 70);
}

#[test]
fn test_cancel_after_partial_withdrawal_settles_remaining_funds() {
    let env = Env::default();
    let (depositor, beneficiary, token_id, vault_client, token_client) = setup_test_env(&env);

    env.ledger().set_timestamp(100);
    vault_client.open_vault(&depositor, &beneficiary, &token_id, &100, &10);

    env.ledger().set_timestamp(103);
    vault_client.release_matured(&1);

    env.ledger().set_timestamp(106);
    vault_client.terminate_vault(&1);

    assert_eq!(token_client.balance(&depositor), 940);
    assert_eq!(token_client.balance(&beneficiary), 60);
    assert_eq!(token_client.balance(&vault_client.address), 0);

    let vault = vault_client.get_vault(&1);
    assert_eq!(vault.principal, 60);
    assert_eq!(vault.withdrawn_amount, 60);
}

#[test]
fn test_self_vault_is_listed_only_once() {
    let env = Env::default();
    let (depositor, _, token_id, vault_client, _) = setup_test_env(&env);

    vault_client.open_vault(&depositor, &depositor, &token_id, &100, &10);

    assert_eq!(
        vault_client.list_user_vaults(&depositor),
        Vec::from_array(&env, [1])
    );
}
