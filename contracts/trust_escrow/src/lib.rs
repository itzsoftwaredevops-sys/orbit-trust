#![no_std]

use soroban_sdk::{contract, contractimpl, Env};

/// Phase 0 scaffold for ORBIT TRUST TrustEscrow.
/// Full agreement state machine, escrow custody, settlement, refunds, and disputes will be implemented in Phase 1.
#[contract]
pub struct TrustEscrow;

#[contractimpl]
impl TrustEscrow {
    pub fn version(_env: Env) -> u32 {
        1
    }
}

#[cfg(test)]
mod test {
    use super::*;
    use soroban_sdk::Env;

    #[test]
    fn test_scaffold_version() {
        let env = Env::default();
        let contract_id = env.register(TrustEscrow, ());
        let client = TrustEscrowClient::new(&env, &contract_id);
        assert_eq!(client.version(), 1);
    }
}
