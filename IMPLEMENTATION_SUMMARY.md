# Authentication & Authorization Implementation Summary

## Overview

This document summarizes the implementation of authentication and authorization for the `/api/customers` endpoint using header-based authentication and Cerbos policy enforcement.

## What Was Implemented

### 1. Authentication Middleware (`src/middleware/auth.middleware.ts`)

Created a new authentication middleware that:
- Extracts user information from HTTP headers (`X-User-*`)
- Validates required fields (user ID, roles, business unit)
- Validates role values against allowed roles
- Attaches authenticated user to `req.user`
- Returns 401 Unauthorized for missing or invalid credentials

**Key Features:**
- Header-based authentication (suitable for API gateway integration)
- Comprehensive validation of user attributes
- Support for all user roles (CEO, Division, RM, etc.)
- Optional authentication mode for flexible endpoints

### 2. Updated `/api/customers` Endpoint

Modified the customer list endpoint to:
- Require authentication via `authenticateUser` middleware
- Extract principal from authenticated user
- Filter customers using Cerbos authorization service
- Return only customers the user has `read` permission for
- Include metadata (total count, user info) in response

### 3. Updated `/api/customers/:id` Endpoint

Added authentication middleware to the single customer endpoint:
- Requires authentication before authorization check
- Uses existing `requirePermission` middleware for fine-grained control
- Returns 403 Forbidden if user lacks permission

### 4. Removed Global Mock Authentication

Removed the global mock authentication middleware that was setting `req.user` for all requests. Now authentication is explicit per endpoint.

## Architecture

```
Request → Authentication Middleware → Authorization Service → Cerbos PDP → Response
          (Extract user from headers)  (Filter resources)     (Policy eval)
```

### Authentication Flow

1. Client sends request with `X-User-*` headers
2. `authenticateUser` middleware extracts and validates headers
3. User object attached to `req.user`
4. Request proceeds to route handler

### Authorization Flow

1. Route handler creates Cerbos Principal from `req.user`
2. Calls `authorizationService.filterResources()` with all customers
3. Cerbos evaluates policies for each customer
4. Returns only customers user has permission to access

## API Usage

### Required Headers

All protected endpoints require these headers:

```
X-User-Id: U02
X-User-Roles: RM
X-User-Bu: SME
```

### Optional Headers

```
X-User-Division: Business Banking L1
X-User-Team-Group: TG1
X-User-Team: Northest 1
X-User-Sub-Team: TL 1
X-User-Coverage-Area: Area 1
X-User-Manager-Id: user:U06
X-User-Title: Relationship Manager
X-User-Oc-Code: 2000
X-User-Location: Bangkok
```

### Example Request for User U02

```bash
curl -X GET http://localhost:3000/api/customers \
  -H "X-User-Id: U02" \
  -H "X-User-Roles: RM" \
  -H "X-User-Bu: SME" \
  -H "X-User-Division: Business Banking L1" \
  -H "X-User-Team-Group: TG1" \
  -H "X-User-Team: Northest 1" \
  -H "X-User-Sub-Team: TL 1" \
  -H "X-User-Coverage-Area: Area 1" \
  -H "X-User-Manager-Id: user:U06"
```

### Example Response

```json
{
  "customers": [
    {
      "id": "customer:001",
      "kind": "customer",
      "attr": {
        "oc_code": "2001",
        "owner": {
          "id": "user:U02",
          "role": "RM",
          "bu": "SME",
          "division": "Business Banking L1",
          "team_group": "TG1",
          "team": "Northest 1",
          "sub_team": "TL 1",
          "coverage_area": "Area 1",
          "manager_id": "user:U06"
        }
      }
    }
  ],
  "total": 1,
  "user": {
    "id": "user:U02",
    "roles": ["RM"]
  }
}
```

## User U02 Test Scenario

### User U02 Profile
- **ID**: `user:U02`
- **Role**: RM (Relationship Manager)
- **Business Unit**: SME
- **Division**: Business Banking L1
- **Team Group**: TG1
- **Team**: Northest 1
- **Sub-team**: TL 1
- **Coverage Area**: Area 1
- **Manager**: user:U06

### Mock Customers in System

1. **customer:001** - Owned by U02 (same user)
   - Owner: user:U02, TG1, Area 1
   - OC Code: 2001

2. **customer:002** - Owned by U03 (different team group)
   - Owner: user:U03, TG2, Area 2
   - OC Code: 3965

3. **customer:003** - Owned by U04 (same team group)
   - Owner: user:U04, TG1, Area 1
   - OC Code: 2100

### Expected Authorization Results for U02

Based on the Cerbos policies:

✅ **customer:001** - ALLOWED
- Reason: U02 is the owner

✅ **customer:003** - ALLOWED (if RM Coverage policy applies)
- Reason: Same team_group (TG1) and coverage_area (Area 1)

❌ **customer:002** - DENIED
- Reason: Different team_group (TG2) and coverage_area (Area 2)

## Testing

### Quick Test

Run the provided test script:

```bash
./test-api.sh
```

This script tests:
1. U02 listing customers (should see 1-2 customers)
2. U02 accessing owned customer (should succeed)
3. U02 accessing unauthorized customer (should fail with 403)
4. Missing authentication (should fail with 401)
5. Different users (U03, Division head, CEO)

### Manual Testing

See `docs/API_TESTING.md` for comprehensive curl examples and test scenarios.

## Files Created/Modified

### Created Files
1. `src/middleware/auth.middleware.ts` - Authentication middleware
2. `docs/API_TESTING.md` - API testing guide
3. `test-api.sh` - Automated test script
4. `IMPLEMENTATION_SUMMARY.md` - This file

### Modified Files
1. `src/index.ts` - Updated endpoints with authentication

## Security Considerations

### Current Implementation (Development)

✅ **Pros:**
- Simple header-based authentication
- Easy to test and debug
- Works well with API gateways
- No token management complexity

⚠️ **Cons:**
- Headers can be spoofed (no cryptographic verification)
- No session management
- No token expiration
- Suitable for internal/trusted networks only

### Production Recommendations

For production deployment, replace header-based auth with:

1. **JWT (JSON Web Tokens)**
   ```typescript
   import jwt from 'jsonwebtoken';
   
   const token = req.headers.authorization?.split(' ')[1];
   const decoded = jwt.verify(token, process.env.JWT_SECRET);
   req.user = decoded;
   ```

2. **OAuth 2.0 / OpenID Connect**
   - Use identity provider (Auth0, Okta, Azure AD)
   - Validate access tokens
   - Extract claims for user attributes

3. **API Gateway Integration**
   - Let API gateway handle authentication
   - Gateway sets trusted headers
   - Application validates gateway signature

4. **Mutual TLS (mTLS)**
   - Client certificate authentication
   - Extract user info from certificate

### Additional Security Measures

1. **Rate Limiting**: Prevent brute force attacks
2. **Audit Logging**: Log all authentication attempts
3. **HTTPS Only**: Encrypt all traffic
4. **CORS Configuration**: Restrict allowed origins
5. **Input Validation**: Sanitize all user inputs
6. **Error Messages**: Don't leak sensitive information

## Integration with Existing Systems

### API Gateway Pattern

```
Client → API Gateway → Auth Service → Application
         (Authenticate)  (Get user)    (Authorize)
                                       (Cerbos)
```

The API gateway:
1. Authenticates the user (JWT, OAuth, etc.)
2. Retrieves user profile and attributes
3. Sets `X-User-*` headers with trusted information
4. Forwards request to application
5. Application validates gateway signature and uses headers

### Microservices Pattern

For microservices, consider:
1. Shared authentication service
2. Service-to-service authentication (mTLS)
3. Propagate user context via headers or JWT
4. Each service validates and authorizes independently

## Performance Considerations

### Current Implementation

- **Batch Authorization**: Uses `filterResources()` which batches Cerbos checks
- **Single Round Trip**: One call to Cerbos for all customers
- **Efficient**: O(n) where n = number of customers

### Optimization Strategies

1. **Caching**: Cache policy decisions (with TTL)
2. **Pagination**: Limit customers per request
3. **Lazy Loading**: Load customer details only after authorization
4. **Database Filtering**: Pre-filter at database level when possible
5. **Connection Pooling**: Reuse Cerbos gRPC connections

## Next Steps

### Immediate
1. ✅ Start Cerbos server: `npm run docker:up`
2. ✅ Start application: `npm run dev`
3. ✅ Run tests: `./test-api.sh`

### Short Term
1. Add integration tests for authentication middleware
2. Add unit tests for authorization filtering
3. Document error codes and responses
4. Add request/response logging

### Long Term
1. Implement JWT authentication
2. Add refresh token support
3. Implement rate limiting
4. Add comprehensive audit logging
5. Set up monitoring and alerting
6. Performance testing and optimization

## Troubleshooting

### Issue: 401 Unauthorized

**Cause**: Missing or invalid authentication headers

**Solution**: Ensure all required headers are present:
- `X-User-Id`
- `X-User-Roles`
- `X-User-Bu`

### Issue: 403 Forbidden

**Cause**: User authenticated but lacks permission

**Solution**: 
1. Check Cerbos policies are loaded
2. Verify user attributes match policy requirements
3. Test authorization with `/api/authz/check` endpoint

### Issue: Empty customer list

**Cause**: User has no access to any customers

**Solution**:
1. Verify user attributes are correct
2. Check if customers exist with matching attributes
3. Review Cerbos policy rules

### Issue: 500 Internal Server Error

**Cause**: Cerbos connection failure or policy error

**Solution**:
1. Ensure Cerbos is running: `docker ps`
2. Check Cerbos logs: `docker logs cerbos`
3. Verify policies are valid: `npm run test:policies`

## Support

For questions or issues:
1. Check `docs/API_TESTING.md` for examples
2. Review `docs/GETTING_STARTED.md` for setup
3. See `docs/ROLES_GUIDE.md` for policy details
4. Check Cerbos logs for policy evaluation details

## Conclusion

The implementation provides:
- ✅ Header-based authentication
- ✅ Cerbos-powered authorization
- ✅ Filtered customer lists based on permissions
- ✅ Comprehensive testing documentation
- ✅ Production-ready architecture (with JWT upgrade)

The system is ready for testing and can be easily upgraded to JWT-based authentication for production use.

