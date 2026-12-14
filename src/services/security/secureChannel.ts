
import {
  xchacha20poly1305,
} from '@noble/ciphers/chacha.js';

import * as Crypto from 'expo-crypto';

import {
  bytesToHex,
  hexToBytes,
  encodeTranscript,
} from './crypto.utils';

import type {
  EncryptedPacket,
  SessionKeys,
} from '../../types/security.types';

const REPLAY_WINDOW = 128;

const MAX_SEQUENCE = 0xffffffff;

const MAX_WIRE_BYTES = 4096;

// Hexadecimal encoding doubles the payload size.
const MAX_PLAINTEXT_BYTES = 1800;

export class SecureChannel {

  private sendSequence = 0;

  private highestReceivedSequence = 0;

  private readonly receivedSequences =
    new Set<number>();

  private readonly sessionId: string;

  private readonly sendKey: Uint8Array;

  private readonly receiveKey: Uint8Array;

  private closed = false;

  constructor(keys: SessionKeys) {

    hexToBytes(keys.sessionId, 32);

    if (

      keys.sendKey.length !== 32 ||

      keys.receiveKey.length !== 32

    ) {

      throw new Error(
        'Invalid session key length.'
      );
    }

    this.sessionId = keys.sessionId;

    // Own independent copies of the keys.
    this.sendKey =
      new Uint8Array(keys.sendKey);

    this.receiveKey =
      new Uint8Array(keys.receiveKey);
  }

  // ========================================
  // Build authenticated packet metadata
  // ========================================

  private buildAAD(
    sequence: number
  ): Uint8Array {

    return encodeTranscript(

      JSON.stringify([

        'context-please:encrypted:v3',

        this.sessionId,

        sequence,

      ])
    );
  }

  // ========================================
  // Encrypt an outgoing packet
  // ========================================

  async encrypt(
    plaintext: string
  ): Promise<EncryptedPacket> {

    if (this.closed) {

      throw new Error(
        'Secure channel is closed.'
      );
    }

    const bytes =
      new TextEncoder().encode(plaintext);

    if (

      bytes.length === 0 ||

      bytes.length > MAX_PLAINTEXT_BYTES

    ) {

      throw new Error(
        'Invalid plaintext size.'
      );
    }

    if (this.sendSequence >= MAX_SEQUENCE) {

      throw new Error(
        'Session sequence exhausted.'
      );
    }

    // Reserve the sequence before awaiting.
    const sequence =
      ++this.sendSequence;

    const nonce =
      await Crypto.getRandomBytesAsync(24);

    if (this.closed) {

      throw new Error(
        'Secure channel is closed.'
      );
    }

    const cipher =
      xchacha20poly1305(

        this.sendKey,

        nonce,

        this.buildAAD(sequence)
      );

    const ciphertext =
      cipher.encrypt(bytes);

    const packet: EncryptedPacket = {

      version: 3,

      type: 'encrypted',

      sessionId: this.sessionId,

      sequence,

      nonce: bytesToHex(nonce),

      ciphertext:
        bytesToHex(ciphertext),

    };

    if (
      JSON.stringify(packet).length >
        MAX_WIRE_BYTES
    ) {

      throw new Error(
        'Encrypted packet is too large.'
      );
    }

    return packet;
  }

  // ========================================
  // Check replay window
  // ========================================

  private canReceive(
    sequence: number
  ): boolean {

    if (

      !Number.isSafeInteger(sequence) ||

      sequence <= 0 ||

      sequence > MAX_SEQUENCE

    ) {

      return false;
    }

    if (
      this.receivedSequences.has(sequence)
    ) {

      return false;
    }

    if (

      sequence <=

        this.highestReceivedSequence -
          REPLAY_WINDOW

    ) {

      return false;
    }

    return true;
  }

  // ========================================
  // Register an authenticated sequence
  // ========================================

  private registerSequence(
    sequence: number
  ): void {

    this.highestReceivedSequence =
      Math.max(

        this.highestReceivedSequence,

        sequence
      );

    this.receivedSequences.add(sequence);

    const minimum =
      this.highestReceivedSequence -
        REPLAY_WINDOW;

    for (
      const previous of this.receivedSequences
    ) {

      if (previous <= minimum) {

        this.receivedSequences.delete(
          previous
        );
      }
    }
  }

  // ========================================
  // Authenticate and decrypt a packet
  // ========================================

  decrypt(
    packet: EncryptedPacket
  ): string | null {

    if (this.closed) return null;

    try {

      if (

        packet.version !== 3 ||

        packet.type !== 'encrypted' ||

        packet.sessionId !==
          this.sessionId ||

        !this.canReceive(packet.sequence) ||

        typeof packet.nonce !== 'string' ||

        !/^[0-9a-f]{48}$/.test(packet.nonce) ||

        typeof packet.ciphertext !== 'string' ||

        packet.ciphertext.length < 34 ||

        packet.ciphertext.length >
          (MAX_PLAINTEXT_BYTES + 16) * 2 ||

        packet.ciphertext.length % 2 !== 0 ||

        !/^[0-9a-f]+$/.test(packet.ciphertext)

      ) {

        return null;
      }

      const nonce =
        hexToBytes(packet.nonce, 24);

      const ciphertext =
        hexToBytes(

          packet.ciphertext,

          packet.ciphertext.length / 2
        );

      const cipher =
        xchacha20poly1305(

          this.receiveKey,

          nonce,

          this.buildAAD(packet.sequence)
        );

      const plaintext =
        cipher.decrypt(ciphertext);

      const decoded =
        new TextDecoder(
          'utf-8',
          { fatal: true }
        ).decode(plaintext);

      // Register sequences only after
      // successful authenticated decryption.
      this.registerSequence(
        packet.sequence
      );

      return decoded;

    } catch {

      return null;
    }
  }

  // ========================================
  // Release session secrets
  // ========================================

  destroy(): void {

    this.closed = true;

    this.sendKey.fill(0);

    this.receiveKey.fill(0);

    this.receivedSequences.clear();

    this.sendSequence = 0;

    this.highestReceivedSequence = 0;
  }
}
