#!/bin/bash

# API Testing Script for User U02
# This script tests the authentication and authorization implementation

BASE_URL="http://localhost:3000"

echo "=========================================="
echo "Testing API with User U02"
echo "=========================================="
echo ""

# Test 1: List customers as U02
echo "Test 1: List customers as User U02 (RM)"
echo "Expected: Should see customer:001 and customer:003"
echo "------------------------------------------"
curl -s -X GET "$BASE_URL/api/customers" \
  -H "X-User-Id: U02" \
  -H "X-User-Roles: RM" \
  -H "X-User-Bu: SME" \
  -H "X-User-Division: Business Banking L1" \
  -H "X-User-Team-Group: TG1" \
  -H "X-User-Team: Northest 1" \
  -H "X-User-Sub-Team: TL 1" \
  -H "X-User-Coverage-Area: Area 1" \
  -H "X-User-Manager-Id: user:U06" | jq '.'
echo ""
echo ""

# Test 2: Get specific customer that U02 owns
echo "Test 2: Get customer:001 (owned by U02)"
echo "Expected: Success - U02 owns this customer"
echo "------------------------------------------"
curl -s -X GET "$BASE_URL/api/customers/001" \
  -H "X-User-Id: U02" \
  -H "X-User-Roles: RM" \
  -H "X-User-Bu: SME" \
  -H "X-User-Division: Business Banking L1" \
  -H "X-User-Team-Group: TG1" \
  -H "X-User-Team: Northest 1" \
  -H "X-User-Sub-Team: TL 1" \
  -H "X-User-Coverage-Area: Area 1" \
  -H "X-User-Manager-Id: user:U06" | jq '.'
echo ""
echo ""

# Test 3: Try to get customer that U02 doesn't have access to
echo "Test 3: Get customer:002 (NOT accessible by U02)"
echo "Expected: 403 Forbidden"
echo "------------------------------------------"
curl -s -X GET "$BASE_URL/api/customers/002" \
  -H "X-User-Id: U02" \
  -H "X-User-Roles: RM" \
  -H "X-User-Bu: SME" \
  -H "X-User-Division: Business Banking L1" \
  -H "X-User-Team-Group: TG1" \
  -H "X-User-Team: Northest 1" \
  -H "X-User-Sub-Team: TL 1" \
  -H "X-User-Coverage-Area: Area 1" \
  -H "X-User-Manager-Id: user:U06" | jq '.'
echo ""
echo ""

# Test 4: Missing authentication headers
echo "Test 4: List customers without authentication"
echo "Expected: 401 Unauthorized"
echo "------------------------------------------"
curl -s -X GET "$BASE_URL/api/customers" | jq '.'
echo ""
echo ""

# Test 5: List customers as U03
echo "Test 5: List customers as User U03 (RM)"
echo "Expected: Should only see customer:002"
echo "------------------------------------------"
curl -s -X GET "$BASE_URL/api/customers" \
  -H "X-User-Id: U03" \
  -H "X-User-Roles: RM" \
  -H "X-User-Bu: SME" \
  -H "X-User-Division: Business Banking L1" \
  -H "X-User-Team-Group: TG2" \
  -H "X-User-Team: Northest 1" \
  -H "X-User-Sub-Team: TL 1" \
  -H "X-User-Coverage-Area: Area 2" \
  -H "X-User-Manager-Id: user:U06" | jq '.'
echo ""
echo ""

# Test 6: List customers as Division head
echo "Test 6: List customers as Division head"
echo "Expected: Should see all 3 customers"
echo "------------------------------------------"
curl -s -X GET "$BASE_URL/api/customers" \
  -H "X-User-Id: U10" \
  -H "X-User-Roles: Division" \
  -H "X-User-Bu: SME" \
  -H "X-User-Division: Business Banking L1" | jq '.'
echo ""
echo ""

# Test 7: List customers as CEO
echo "Test 7: List customers as CEO"
echo "Expected: Should see all 3 customers"
echo "------------------------------------------"
curl -s -X GET "$BASE_URL/api/customers" \
  -H "X-User-Id: U01" \
  -H "X-User-Roles: CEO" \
  -H "X-User-Bu: SME" | jq '.'
echo ""
echo ""

echo "=========================================="
echo "Testing Complete"
echo "=========================================="

