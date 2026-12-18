// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

contract CroutonFaucet is ReentrancyGuard {
    using SafeERC20 for IERC20;

    IERC20 public immutable token;
    mapping(address => uint256) public nextClaimAt;

    error InvalidToken();
    error InvalidPhrase();
    error CoolingDown(uint256 availableAt);
    error InsufficientFunds();

    event Claimed(address indexed recipient, uint256 amount, uint256 nextClaimAt);

    constructor(IERC20 token_) {
        if (address(token_).code.length == 0) revert InvalidToken();
        token = token_;
    }

    function claim(string calldata phrase) external nonReentrant {
        if (keccak256(bytes(phrase)) != keccak256("still here")) revert InvalidPhrase();
        if (block.timestamp < nextClaimAt[msg.sender]) revert CoolingDown(nextClaimAt[msg.sender]);

        uint256 available = token.balanceOf(address(this)) / 1e18;
        if (available < 3) revert InsufficientFunds();
        uint256 maximum = available < 5 ? available : 5;
        uint256 random = uint256(keccak256(abi.encode(block.prevrandao, blockhash(block.number - 1), msg.sender)));
        uint256 amount = (3 + random % (maximum - 2)) * 1e18;

        uint256 next = block.timestamp + 15 minutes;
        nextClaimAt[msg.sender] = next;
        token.safeTransfer(msg.sender, amount);
        emit Claimed(msg.sender, amount, next);
    }
}
