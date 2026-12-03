#[test_only]
module proof_of_existence::core_tests;

use proof_of_existence::core::{Self, ProofObject};
use proof_of_existence::registry::{Self, ProofRegistry};
use std::string;
use sui::clock;
use sui::event;
use sui::test_scenario as ts;

// ============ Test Addresses ============
const ALICE: address = @0xA;
const BOB: address = @0xB;

// ============ Test Fixtures ============
fun sample_hash(): string::String {
    string::utf8(b"0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef")
}

fun sample_blob_id(): string::String {
    string::utf8(b"abcdefghijklmnopqrstuvwxyz0123456789ABCDEFG")
}

fun sample_name(): string::String {
    string::utf8(b"Test Proof")
}

fun sample_description(): string::String {
    string::utf8(b"A test proof of existence")
}

fun sample_location(): string::String {
    string::utf8(b"Ho Chi Minh City")
}

fun sample_category(): string::String {
    string::utf8(b"document")
}

// ============ Test 1: create_proof success ============
#[test]
fun test_create_proof_success() {
    let mut scenario = ts::begin(ALICE);

    // 1. Khởi tạo ProofRegistry shared object
    {
        registry::init_for_testing(ts::ctx(&mut scenario));
    };

    // 2. ALICE tạo proof
    ts::next_tx(&mut scenario, ALICE);
    {
        let mut registry = ts::take_shared<ProofRegistry>(&scenario);
        let clock = clock::create_for_testing(ts::ctx(&mut scenario));

        core::create_proof(
            &mut registry,
            sample_hash(),
            sample_blob_id(),
            sample_name(),
            sample_description(),
            sample_location(),
            sample_category(),
            &clock,
            ts::ctx(&mut scenario),
        );

        assert!(registry::registry_total(&registry) == 1, 0);
        assert!(event::events_by_type<core::ProofCreated>().length() == 1, 10);

        clock::destroy_for_testing(clock);
        ts::return_shared(registry);
    };

    // 3. Kiểm tra ProofObject của ALICE
    ts::next_tx(&mut scenario, ALICE);
    {
        let proof = ts::take_from_sender<ProofObject>(&scenario);

        assert!(core::proof_owner(&proof) == ALICE, 1);
        assert!(core::proof_hash(&proof) == sample_hash(), 2);
        assert!(core::proof_blob_id(&proof) == sample_blob_id(), 3);

        ts::return_to_sender(&scenario, proof);
    };

    ts::end(scenario);
}

// ============ Test 2: duplicate hash should fail ============
#[test]
#[expected_failure(abort_code = core::EHashAlreadyExists)]
fun test_create_proof_duplicate_hash_should_fail() {
    let mut scenario = ts::begin(ALICE);

    {
        registry::init_for_testing(ts::ctx(&mut scenario));
    };

    // ALICE tạo proof lần 1 -> thành công
    ts::next_tx(&mut scenario, ALICE);
    {
        let mut registry = ts::take_shared<ProofRegistry>(&scenario);
        let clock = clock::create_for_testing(ts::ctx(&mut scenario));

        core::create_proof(
            &mut registry,
            sample_hash(),
            sample_blob_id(),
            sample_name(),
            sample_description(),
            sample_location(),
            sample_category(),
            &clock,
            ts::ctx(&mut scenario),
        );

        clock::destroy_for_testing(clock);
        ts::return_shared(registry);
    };

    // BOB tạo proof cùng hash -> abort EHashAlreadyExists
    ts::next_tx(&mut scenario, BOB);
    {
        let mut registry = ts::take_shared<ProofRegistry>(&scenario);
        let clock = clock::create_for_testing(ts::ctx(&mut scenario));

        core::create_proof(
            &mut registry,
            sample_hash(),
            sample_blob_id(),
            sample_name(),
            sample_description(),
            sample_location(),
            sample_category(),
            &clock,
            ts::ctx(&mut scenario),
        );

        clock::destroy_for_testing(clock);
        ts::return_shared(registry);
    };

    ts::end(scenario);
}

// ============ Test 3: verify_proof & get_proof_id ============
#[test]
fun test_verify_and_get_proof_id() {
    let mut scenario = ts::begin(ALICE);

    {
        registry::init_for_testing(ts::ctx(&mut scenario));
    };

    // 1. Trước khi tạo proof: verify = false, get_proof_id = none
    ts::next_tx(&mut scenario, ALICE);
    {
        let registry = ts::take_shared<ProofRegistry>(&scenario);

        assert!(core::verify_proof(&registry, sample_hash()) == false, 0);
        assert!(option::is_none(&core::get_proof_id(&registry, sample_hash())), 1);

        ts::return_shared(registry);
    };

    // 2. ALICE tạo proof
    ts::next_tx(&mut scenario, ALICE);
    {
        let mut registry = ts::take_shared<ProofRegistry>(&scenario);
        let clock = clock::create_for_testing(ts::ctx(&mut scenario));

        core::create_proof(
            &mut registry,
            sample_hash(),
            sample_blob_id(),
            sample_name(),
            sample_description(),
            sample_location(),
            sample_category(),
            &clock,
            ts::ctx(&mut scenario),
        );

        clock::destroy_for_testing(clock);
        ts::return_shared(registry);
    };

    // 3. Sau khi tạo proof: verify = true, get_proof_id = some
    ts::next_tx(&mut scenario, ALICE);
    {
        let registry = ts::take_shared<ProofRegistry>(&scenario);

        assert!(core::verify_proof(&registry, sample_hash()) == true, 2);
        assert!(option::is_some(&core::get_proof_id(&registry, sample_hash())), 3);

        ts::return_shared(registry);
    };

    ts::end(scenario);
}

// ============ Test 4: revoke_proof success ============
#[test]
fun test_revoke_proof_success() {
    let mut scenario = ts::begin(ALICE);

    {
        registry::init_for_testing(ts::ctx(&mut scenario));
    };

    // ALICE tạo proof
    ts::next_tx(&mut scenario, ALICE);
    {
        let mut registry = ts::take_shared<ProofRegistry>(&scenario);
        let clock = clock::create_for_testing(ts::ctx(&mut scenario));

        core::create_proof(
            &mut registry,
            sample_hash(),
            sample_blob_id(),
            sample_name(),
            sample_description(),
            sample_location(),
            sample_category(),
            &clock,
            ts::ctx(&mut scenario),
        );

        clock::destroy_for_testing(clock);
        ts::return_shared(registry);
    };

    // ALICE revoke proof
    ts::next_tx(&mut scenario, ALICE);
    {
        let mut registry = ts::take_shared<ProofRegistry>(&scenario);
        let proof = ts::take_from_sender<ProofObject>(&scenario);

        core::revoke_proof(&mut registry, proof, ts::ctx(&mut scenario));

        assert!(registry::registry_total(&registry) == 0, 0);
        assert!(core::verify_proof(&registry, sample_hash()) == false, 1);
        assert!(option::is_none(&core::get_proof_id(&registry, sample_hash())), 2);
        assert!(event::events_by_type<core::ProofRevoked>().length() == 1, 3);

        ts::return_shared(registry);
    };

    ts::end(scenario);
}

// ============ Test 5: revoke_proof by non-owner should fail ============
#[test]
#[expected_failure(abort_code = core::ENotOwner)]
fun test_revoke_proof_by_non_owner_should_fail() {
    let mut scenario = ts::begin(ALICE);

    {
        registry::init_for_testing(ts::ctx(&mut scenario));
    };

    // ALICE tạo proof
    ts::next_tx(&mut scenario, ALICE);
    {
        let mut registry = ts::take_shared<ProofRegistry>(&scenario);
        let clock = clock::create_for_testing(ts::ctx(&mut scenario));

        core::create_proof(
            &mut registry,
            sample_hash(),
            sample_blob_id(),
            sample_name(),
            sample_description(),
            sample_location(),
            sample_category(),
            &clock,
            ts::ctx(&mut scenario),
        );

        clock::destroy_for_testing(clock);
        ts::return_shared(registry);
    };

    // BOB lấy ProofObject của ALICE và cố tình revoke -> abort ENotOwner
    ts::next_tx(&mut scenario, BOB);
    {
        let mut registry = ts::take_shared<ProofRegistry>(&scenario);
        let proof = ts::take_from_address<ProofObject>(&scenario, ALICE);

        core::revoke_proof(&mut registry, proof, ts::ctx(&mut scenario));

        ts::return_shared(registry);
    };

    ts::end(scenario);
}

// Regression tests for canonical input validation, including direct calls outside the UI.
fun create_with(hash: string::String, blob: string::String, name: string::String) {
    let mut scenario = ts::begin(ALICE);
    registry::init_for_testing(ts::ctx(&mut scenario));
    ts::next_tx(&mut scenario, ALICE);
    let mut registry = ts::take_shared<ProofRegistry>(&scenario);
    let clock = clock::create_for_testing(ts::ctx(&mut scenario));
    core::create_proof(&mut registry, hash, blob, name, sample_description(), sample_location(), sample_category(), &clock, ts::ctx(&mut scenario));
    clock::destroy_for_testing(clock);
    ts::return_shared(registry);
    ts::end(scenario);
}

#[test]
#[expected_failure(abort_code = core::EInvalidHash, location = core)]
fun rejects_short_hash() { create_with(string::utf8(b"abc"), sample_blob_id(), sample_name()); }

#[test]
#[expected_failure(abort_code = core::EInvalidHash, location = core)]
fun rejects_uppercase_hash() { create_with(string::utf8(b"ABCDEF0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcd"), sample_blob_id(), sample_name()); }

#[test]
#[expected_failure(abort_code = core::EInvalidHash, location = core)]
fun rejects_non_hex_hash() { create_with(string::utf8(b"g123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef"), sample_blob_id(), sample_name()); }

#[test]
#[expected_failure(abort_code = core::EInvalidBlobId, location = core)]
fun rejects_invalid_blob() { create_with(sample_hash(), string::utf8(b"invalid"), sample_name()); }

#[test]
#[expected_failure(abort_code = core::EInvalidBlobId, location = core)]
fun rejects_blob_with_invalid_characters() { create_with(sample_hash(), string::utf8(b"!bcdefghijklmnopqrstuvwxyz0123456789ABCDEFG"), sample_name()); }

#[test]
#[expected_failure(abort_code = core::EInvalidMetadata, location = core)]
fun rejects_empty_name() { create_with(sample_hash(), sample_blob_id(), string::utf8(b"")); }

#[test]
#[expected_failure(abort_code = core::EInvalidMetadata, location = core)]
fun rejects_oversized_name() {
    let mut bytes = vector[];
    let mut i: u64 = 0;
    while (i < 257) { bytes.push_back(97); i = i + 1; };
    create_with(sample_hash(), sample_blob_id(), string::utf8(bytes));
}

#[test]
fun timestamp_and_reregister_after_revocation() {
    let mut scenario = ts::begin(ALICE);
    registry::init_for_testing(ts::ctx(&mut scenario));
    ts::next_tx(&mut scenario, ALICE);
    {
        let mut registry = ts::take_shared<ProofRegistry>(&scenario);
        let mut clock = clock::create_for_testing(ts::ctx(&mut scenario));
        clock::set_for_testing(&mut clock, 1700000000000);
        core::create_proof(&mut registry, sample_hash(), sample_blob_id(), sample_name(), sample_description(), sample_location(), sample_category(), &clock, ts::ctx(&mut scenario));
        clock::destroy_for_testing(clock);
        ts::return_shared(registry);
    };
    ts::next_tx(&mut scenario, ALICE);
    {
        let mut registry = ts::take_shared<ProofRegistry>(&scenario);
        let proof = ts::take_from_sender<ProofObject>(&scenario);
        assert!(core::proof_created_at(&proof) == 1700000000000, 0);
        assert!(option::destroy_some(core::get_proof_id(&registry, sample_hash())) == object::id(&proof), 1);
        core::revoke_proof(&mut registry, proof, ts::ctx(&mut scenario));
        ts::return_shared(registry);
    };
    ts::next_tx(&mut scenario, BOB);
    {
        let mut registry = ts::take_shared<ProofRegistry>(&scenario);
        let clock = clock::create_for_testing(ts::ctx(&mut scenario));
        core::create_proof(&mut registry, sample_hash(), sample_blob_id(), sample_name(), sample_description(), sample_location(), sample_category(), &clock, ts::ctx(&mut scenario));
        assert!(registry::registry_total(&registry) == 1, 2);
        clock::destroy_for_testing(clock);
        ts::return_shared(registry);
    };
    ts::end(scenario);
}

#[test]
#[expected_failure(abort_code = core::ERegistryMismatch, location = core)]
fun rejects_revocation_in_wrong_registry() {
    let mut scenario = ts::begin(ALICE);
    registry::init_for_testing(ts::ctx(&mut scenario));
    ts::next_tx(&mut scenario, ALICE);
    {
        let mut registry = ts::take_shared<ProofRegistry>(&scenario);
        let clock = clock::create_for_testing(ts::ctx(&mut scenario));
        core::create_proof(&mut registry, sample_hash(), sample_blob_id(), sample_name(), sample_description(), sample_location(), sample_category(), &clock, ts::ctx(&mut scenario));
        clock::destroy_for_testing(clock);
        ts::return_shared(registry);
        registry::init_for_testing(ts::ctx(&mut scenario));
    };
    ts::next_tx(&mut scenario, ALICE);
    let mut other_registry = ts::take_shared<ProofRegistry>(&scenario);
    let proof = ts::take_from_sender<ProofObject>(&scenario);
    core::revoke_proof(&mut other_registry, proof, ts::ctx(&mut scenario));
    ts::return_shared(other_registry);
    ts::end(scenario);
}
