#!/bin/bash

# Role Validation Script
# This script checks if all roles are properly configured across all files

set -e

echo "🔍 Validating role configuration..."
echo ""

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Files to check
PRINCIPAL_SCHEMA="cerbos/policies/_schemas/principal_attributes_schema.json"
PRINCIPAL_MODEL="src/models/principal.model.ts"
VVIP_DERIVED_ROLES="cerbos/policies/derived_roles/customer_vvip_roles.yaml"

# Extract roles from principal_attributes_schema.json
echo "📋 Extracting roles from principal schema..."
SCHEMA_ROLES=$(grep -A 20 '"enum"' "$PRINCIPAL_SCHEMA" | grep '          "' | sed 's/.*"\(.*\)".*/\1/' | grep -v ',$' | sed 's/,$//' | sort)

# Extract roles from principal.model.ts
echo "📋 Extracting roles from TypeScript model..."
MODEL_ROLES=$(grep "| '" "$PRINCIPAL_MODEL" | sed "s/.*| '\(.*\)'.*/\1/" | grep -v '^$' | sort)

# Extract roles from VVIP derived roles
echo "📋 Extracting roles from VVIP derived roles..."
VVIP_DENY_ROLES=$(grep -A 50 'name: non_vvip_user' "$VVIP_DERIVED_ROLES" | grep '        - "' | sed 's/.*- "\(.*\)".*/\1/' | sort)

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "📊 Role Comparison"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""

# Count roles
SCHEMA_COUNT=$(echo "$SCHEMA_ROLES" | wc -l | tr -d ' ')
MODEL_COUNT=$(echo "$MODEL_ROLES" | wc -l | tr -d ' ')
VVIP_COUNT=$(echo "$VVIP_DENY_ROLES" | wc -l | tr -d ' ')

echo "Roles in principal_attributes_schema.json:        $SCHEMA_COUNT"
echo "Roles in principal.model.ts:    $MODEL_COUNT"
echo "Roles in VVIP deny list:        $VVIP_COUNT"
echo ""

# Check for missing roles
ERRORS=0
WARNINGS=0

echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "🔍 Checking for inconsistencies..."
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""

# Check if roles in schema are in model
echo "Checking principal_attributes_schema.json → principal.model.ts..."
while IFS= read -r role; do
  if ! echo "$MODEL_ROLES" | grep -q "^$role$"; then
    echo -e "${RED}❌ Role '$role' is in principal_attributes_schema.json but NOT in principal.model.ts${NC}"
    ERRORS=$((ERRORS + 1))
  fi
done <<< "$SCHEMA_ROLES"

# Check if roles in model are in schema
echo "Checking principal.model.ts → principal_attributes_schema.json..."
while IFS= read -r role; do
  if ! echo "$SCHEMA_ROLES" | grep -q "^$role$"; then
    echo -e "${RED}❌ Role '$role' is in principal.model.ts but NOT in principal_attributes_schema.json${NC}"
    ERRORS=$((ERRORS + 1))
  fi
done <<< "$MODEL_ROLES"

# Check VVIP deny list
echo "Checking VVIP deny list..."
while IFS= read -r role; do
  # Skip VVIP role itself (it should NOT be in deny list)
  if [ "$role" = "VVIP" ]; then
    if echo "$VVIP_DENY_ROLES" | grep -q "^$role$"; then
      echo -e "${RED}❌ VVIP role should NOT be in the deny list!${NC}"
      ERRORS=$((ERRORS + 1))
    fi
    continue
  fi
  
  # All other roles should be in deny list
  if ! echo "$VVIP_DENY_ROLES" | grep -q "^$role$"; then
    echo -e "${YELLOW}⚠️  Role '$role' is NOT in VVIP deny list - will have VVIP access!${NC}"
    WARNINGS=$((WARNINGS + 1))
  fi
done <<< "$SCHEMA_ROLES"

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "📋 Summary"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""

if [ $ERRORS -eq 0 ] && [ $WARNINGS -eq 0 ]; then
  echo -e "${GREEN}✅ All roles are properly configured!${NC}"
  echo ""
  echo "Roles found:"
  echo "$SCHEMA_ROLES" | while read -r role; do
    if [ "$role" = "VVIP" ]; then
      echo "  - $role (has VVIP access)"
    else
      echo "  - $role (denied VVIP access)"
    fi
  done
  exit 0
else
  echo -e "${RED}Errors: $ERRORS${NC}"
  echo -e "${YELLOW}Warnings: $WARNINGS${NC}"
  echo ""
  
  if [ $ERRORS -gt 0 ]; then
    echo "❌ Please fix the errors above before proceeding."
    exit 1
  fi
  
  if [ $WARNINGS -gt 0 ]; then
    echo "⚠️  Please review the warnings above."
    echo "   If a role should have VVIP access, this is expected."
    echo "   Otherwise, add it to the VVIP deny list in:"
    echo "   $VVIP_DERIVED_ROLES"
    exit 0
  fi
fi

