#![no_std]

use soroban_sdk::{contract, contractimpl, Env};

/// Phase 0 scaffold for ORBIT TRUST AgentRegistry.
/// Full identity, ownership, key rotation, and revocation logic will be implemented in Phase 1.
#[contract]
pub struct AgentRegistry;

#[contractimpl]
impl AgentRegistry {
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
        let contract_id = env.register(AgentRegistry, ());
        let client = AgentRegistryClient::new(&env, &contract_id);
        assert_eq!(client.version(), 1);
    }
}
