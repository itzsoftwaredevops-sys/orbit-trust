use soroban_sdk::contracterror;

/// Standardized error codes for AgentRegistry (100..=199).
#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum RegistryError {
    AlreadyInitialized = 100,
    NotInitialized = 101,
    Unauthorized = 102,
    AgentAlreadyExists = 103,
    AgentNotFound = 104,
    AgentRevoked = 105,
    AgentNotActive = 106,
    AgentNotSuspended = 107,
    InvalidInput = 108,
    InvalidKeyCommitment = 109,
    MetadataUriTooLong = 110,
    ArithmeticOverflow = 111,
}
