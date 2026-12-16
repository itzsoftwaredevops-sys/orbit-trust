use soroban_sdk::contracterror;

/// Standardized error codes for ProofVerifier (400..=499).
#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum ProofError {
    AlreadyInitialized = 400,
    NotInitialized = 401,
    Unauthorized = 402,
    ProofAlreadyExists = 403,
    ProofNotFound = 404,
    CircuitAlreadyExists = 405,
    CircuitNotFound = 406,
    CircuitRevoked = 407,
    InvalidInput = 408,
    InputTooLarge = 409,
    InvalidPublicInputsCount = 410,
    InvalidZkProof = 411,
    ArithmeticOverflow = 412,
}
