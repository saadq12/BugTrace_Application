import assert from "node:assert/strict";
import { after, before, beforeEach, describe, it } from "node:test";
import mongoose from "mongoose";
import cloudinary from "../src/config/cloudinary.js";
import Attachment from "../src/models/attachment.model.js";
import Bug from "../src/models/bugs.model.js";
import CascadeCleanup from "../src/models/cascadeCleanup.model.js";
import Comment from "../src/models/comment.model.js";
import Membership from "../src/models/membership.model.js";
import Notification from "../src/models/notification.model.js";
import Project from "../src/models/projects.model.js";
import Token from "../src/models/Token.js";
import User from "../src/models/user.model.js";
import Workspace from "../src/models/workspace.model.js";
import { Workspacecontroller } from "../src/controllers/workspaceController.js";
import { projectController } from "../src/controllers/projectController.js";
import { createBug, deleteBug, assignBug } from "../src/controllers/bugController.js";
import { createComment } from "../src/controllers/commentController.js";
import { uploadAttachments } from "../src/controllers/attachmentController.js";
import { getMyNotifications } from "../src/controllers/notificationController.js";
import {
  processBugCascadeCleanup,
  processPendingAttachmentCleanups,
  processPendingCascadeCleanups,
} from "../src/services/cascadeCleanupService.js";
import { supportsTransactions } from "../src/utils/transactions.js";
import { requireActiveProject } from "../src/middleware/workspaceAccessMiddleware.js";

const mongoTestUrl = process.env.MONGO_TEST_URL;
process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "integration-test-secret-with-at-least-32-characters";
process.env.CORS_ORIGINS = "http://localhost:5173";
process.env.AUTH_RATE_LIMIT_WINDOW_MS = "60000";
process.env.AUTH_RATE_LIMIT_MAX = "100";
process.env.MONGO_DB_URL = mongoTestUrl || "mongodb://127.0.0.1:27017/unused";
process.env.CLOUDINARY_CLOUD_NAME = "integration-test-cloud";
process.env.CLOUDINARY_API_KEY = "integration-test-key";
process.env.CLOUDINARY_API_SECRET = "integration-test-secret";

const models = [
  Attachment,
  Bug,
  CascadeCleanup,
  Comment,
  Membership,
  Notification,
  Project,
  Token,
  User,
  Workspace,
];
let apiServer;
let apiBaseUrl;

const response = () => ({
  statusCode: 0,
  body: null,
  status(code) {
    this.statusCode = code;
    return this;
  },
  json(body) {
    this.body = body;
    return this;
  },
});

const createUser = (suffix) =>
  User.create({
    name: `User ${suffix}`,
    email: `${suffix}-${new mongoose.Types.ObjectId()}@example.test`,
    password: "test-password-hash",
  });

const createWorkspace = async (owner) => {
  const workspace = await Workspace.create({
    name: `Workspace ${new mongoose.Types.ObjectId()}`,
    slug: `workspace-${new mongoose.Types.ObjectId()}`,
    owner: owner._id,
  });
  await Membership.create({
    user: owner._id,
    workspace: workspace._id,
    role: "owner",
    status: "active",
  });
  return workspace;
};

const createProject = (workspace, creator) =>
  Project.create({
    name: `Project ${new mongoose.Types.ObjectId()}`,
    workspace: workspace._id,
    createdBy: creator._id,
  });

const createBugRecord = (workspace, project, reporter, extra = {}) =>
  Bug.create({
    reference: `BUG-${new mongoose.Types.ObjectId().toString()}`,
    title: "Test bug",
    description: "Test description",
    workspace: workspace._id,
    project: project._id,
    reporter: reporter._id,
    expectedResult: "Expected",
    actualResult: "Actual",
    ...extra,
  });

const requestFor = (workspace, project, user, extra = {}) => ({
  params: {
    workspaceId: String(workspace._id),
    projectId: String(project._id),
    ...(extra.bugId ? { bugId: String(extra.bugId) } : {}),
    ...(extra.memberId ? { memberId: String(extra.memberId) } : {}),
  },
  user: { _id: user._id, name: user.name },
  body: extra.body || {},
});

describe("MongoDB data-integrity integration tests", { skip: !mongoTestUrl }, () => {
  before(async () => {
    await mongoose.connect(mongoTestUrl);
    await Promise.all(models.map((model) => model.init()));

    const { default: app } = await import("../src/app.js");
    apiServer = await new Promise((resolve) => {
      const server = app.listen(0, "127.0.0.1", () => resolve(server));
    });
    apiBaseUrl = `http://127.0.0.1:${apiServer.address().port}`;
  });

  beforeEach(async () => {
    await Promise.all(models.map((model) => model.deleteMany({})));
  });

  after(async () => {
    if (apiServer) {
      await new Promise((resolve, reject) => {
        apiServer.close((error) => {
          if (error) reject(error);
          else resolve();
        });
      });
    }

    if (mongoose.connection.readyState === 1) {
      await mongoose.connection.dropDatabase();
      await mongoose.disconnect();
    }
  });

  it("completes HTTP authentication and blocks another user's workspace access", async () => {
    const ownerEmail = `http-owner-${new mongoose.Types.ObjectId()}@example.test`;
    const password = "safe-integration-password";
    const registration = await fetch(`${apiBaseUrl}/api/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "HTTP Owner",
        email: ownerEmail,
        password,
      }),
    });

    assert.equal(registration.status, 201);
    const registrationBody = await registration.json();
    assert.equal(typeof registrationBody.token, "string");

    const currentUser = await fetch(`${apiBaseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${registrationBody.token}` },
    });
    assert.equal(currentUser.status, 200);

    const workspaceResponse = await fetch(`${apiBaseUrl}/api/workspaces`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${registrationBody.token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ name: "HTTP isolated workspace" }),
    });
    assert.equal(workspaceResponse.status, 201);
    const workspaceBody = await workspaceResponse.json();
    const workspaceId = workspaceBody.data._id;

    const login = await fetch(`${apiBaseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: ownerEmail, password }),
    });
    assert.equal(login.status, 200);
    const loginBody = await login.json();

    const outsiderRegistration = await fetch(
      `${apiBaseUrl}/api/auth/register`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "HTTP Outsider",
          email: `http-outsider-${new mongoose.Types.ObjectId()}@example.test`,
          password,
        }),
      },
    );
    assert.equal(outsiderRegistration.status, 201);
    const outsiderBody = await outsiderRegistration.json();

    const outsiderAccess = await fetch(
      `${apiBaseUrl}/api/projects/${workspaceId}`,
      {
        headers: { Authorization: `Bearer ${outsiderBody.token}` },
      },
    );
    assert.equal(outsiderAccess.status, 403);

    const ownerAccess = await fetch(
      `${apiBaseUrl}/api/projects/${workspaceId}`,
      {
        headers: { Authorization: `Bearer ${loginBody.token}` },
      },
    );
    assert.equal(ownerAccess.status, 200);

    const logout = await fetch(`${apiBaseUrl}/api/auth/logout`, {
      method: "POST",
      headers: { Authorization: `Bearer ${loginBody.token}` },
    });
    assert.equal(logout.status, 200);

    const revokedAccess = await fetch(`${apiBaseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${loginBody.token}` },
    });
    assert.equal(revokedAccess.status, 401);
  });

  it("completes the authorized invitation, notification, acceptance, and decline lifecycle", async () => {
    const password = "safe-integration-password";
    const register = async (prefix, name) => {
      const email = `${prefix}-${new mongoose.Types.ObjectId()}@example.test`;
      const response = await fetch(`${apiBaseUrl}/api/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          password,
        }),
      });
      assert.equal(response.status, 201);
      const registration = await response.json();
      return {
        ...registration,
        email,
        user: await User.findOne({ email }),
      };
    };
    const request = (path, token, method = "GET", body) =>
      fetch(`${apiBaseUrl}${path}`, {
        method,
        headers: {
          Authorization: `Bearer ${token}`,
          ...(body ? { "Content-Type": "application/json" } : {}),
        },
        ...(body ? { body: JSON.stringify(body) } : {}),
      });

    const owner = await register("lifecycle-owner", "Workspace Owner");
    const qa = await register("lifecycle-qa", "QA User");
    const declinedUser = await register("lifecycle-decline", "Declining User");
    const revokedUser = await register("lifecycle-revoke", "Revoked User");
    const outsider = await register("lifecycle-outsider", "Uninvited User");
    const createdWorkspace = await request(
      "/api/workspaces",
      owner.token,
      "POST",
      { name: `Invitation lifecycle ${new mongoose.Types.ObjectId()}` },
    );
    assert.equal(createdWorkspace.status, 201);
    const { data: workspace } = await createdWorkspace.json();
    const workspacePath = `/api/workspaces/${workspace._id}`;

    const invitationResponse = await request(
      `${workspacePath}/invite`,
      owner.token,
      "POST",
      { email: qa.email, role: "qa" },
    );
    assert.equal(invitationResponse.status, 201);
    const invitation = (await invitationResponse.json()).data;
    assert.equal(invitation.status, "invited");
    assert.equal(invitation.invitationStatus, "pending");
    assert.equal(invitation.role, "qa");
    assert.equal(String(invitation.invitedBy), String(owner.user._id));

    const duplicateInvitation = await request(
      `${workspacePath}/invite`,
      owner.token,
      "POST",
      { email: qa.email, role: "qa" },
    );
    assert.equal(duplicateInvitation.status, 409);

    const unauthorizedInvite = await request(
      `${workspacePath}/invite`,
      outsider.token,
      "POST",
      { email: qa.email, role: "qa" },
    );
    assert.equal(unauthorizedInvite.status, 403);

    const blockedProjects = await request(
      `/api/projects/${workspace._id}`,
      qa.token,
    );
    assert.equal(blockedProjects.status, 403);

    const qaNotifications = await request("/api/notifications", qa.token);
    const notificationBody = await qaNotifications.json();
    assert.equal(qaNotifications.status, 200);
    assert.equal(notificationBody.count, 1);
    assert.equal(notificationBody.data[0].type, "workspace_invitation");
    assert.equal(notificationBody.data[0].invitation.role, "qa");
    assert.equal(notificationBody.data[0].workspace.name, workspace.name);
    assert.equal(notificationBody.data[0].inviter.name, "Workspace Owner");

    const activeMemberList = await request(
      `${workspacePath}/members`,
      owner.token,
    );
    assert.equal(
      (await activeMemberList.json()).data.some(
        (member) => String(member.id) === String(qa.user._id),
      ),
      false,
    );
    const invitationMemberList = await request(
      `${workspacePath}/members?includeInvitations=true`,
      owner.token,
    );
    const listedInvite = (await invitationMemberList.json()).data.find(
      (member) => String(member.id) === String(qa.user._id),
    );
    assert.equal(listedInvite.status, "invited");
    assert.equal(listedInvite.role, "qa");

    const outsiderNotifications = await request("/api/notifications", outsider.token);
    assert.equal((await outsiderNotifications.json()).count, 0);

    const wrongRecipientAccept = await request(
      `${workspacePath}/accept-invitation`,
      outsider.token,
      "PATCH",
    );
    assert.equal(wrongRecipientAccept.status, 404);

    const acceptResponses = await Promise.all([
      request(`${workspacePath}/accept-invitation`, qa.token, "PATCH", {
        role: "manager",
      }),
      request(`${workspacePath}/accept-invitation`, qa.token, "PATCH", {
        role: "owner",
      }),
    ]);
    assert.deepEqual(
      acceptResponses.map((response) => response.status).sort(),
      [200, 409],
    );
    const activeMembership = await Membership.findById(invitation._id);
    assert.equal(activeMembership.status, "active");
    assert.equal(activeMembership.invitationStatus, "accepted");
    assert.equal(activeMembership.role, "qa");

    const availableWorkspaces = await request(
      "/api/workspaces/my-workspaces",
      qa.token,
    );
    assert.equal(
      (await availableWorkspaces.json()).data.some(
        (item) => item._id === String(workspace._id),
      ),
      true,
    );
    const accessibleProjects = await request(
      `/api/projects/${workspace._id}`,
      qa.token,
    );
    assert.equal(accessibleProjects.status, 200);

    const declinedInvitation = await request(
      `${workspacePath}/invite`,
      owner.token,
      "POST",
      { email: declinedUser.email, role: "developer" },
    );
    assert.equal(declinedInvitation.status, 201);
    const declineResponse = await request(
      `${workspacePath}/decline-invitation`,
      declinedUser.token,
      "PATCH",
    );
    assert.equal(declineResponse.status, 200);
    const declinedMembership = await Membership.findById(
      (await declinedInvitation.json()).data._id,
    );
    assert.equal(declinedMembership.status, "inactive");
    assert.equal(declinedMembership.invitationStatus, "declined");

    const declinedAccept = await request(
      `${workspacePath}/accept-invitation`,
      declinedUser.token,
      "PATCH",
    );
    assert.equal(declinedAccept.status, 409);

    const revokedInvitation = await request(
      `${workspacePath}/invite`,
      owner.token,
      "POST",
      { email: revokedUser.email, role: "developer" },
    );
    assert.equal(revokedInvitation.status, 201);
    const revokedMembershipId = (await revokedInvitation.json()).data._id;
    const revokeResponse = await request(
      `${workspacePath}/members/${revokedMembershipId}`,
      owner.token,
      "DELETE",
    );
    assert.equal(revokeResponse.status, 200);
    const revokedMembership = await Membership.findById(revokedMembershipId);
    assert.equal(revokedMembership.status, "inactive");
    assert.equal(revokedMembership.invitationStatus, "revoked");
    const revokedAccept = await request(
      `${workspacePath}/accept-invitation`,
      revokedUser.token,
      "PATCH",
    );
    assert.equal(revokedAccept.status, 409);
  });

  it("confirms and reopens QA bugs with multiple notifications in a transaction", async (t) => {
    if (!supportsTransactions()) {
      t.skip("Requires a replica set or sharded MongoDB deployment");
      return;
    }

    const owner = await createUser("qa-status-owner");
    const developer = await createUser("qa-status-developer");
    const workspace = await createWorkspace(owner);
    const project = await createProject(workspace, owner);
    const qaEmail = `qa-status-${new mongoose.Types.ObjectId()}@example.test`;
    const qaRegistrationResponse = await fetch(
      `${apiBaseUrl}/api/auth/register`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "QA Status User",
          email: qaEmail,
          password: "safe-integration-password",
        }),
      },
    );
    assert.equal(qaRegistrationResponse.status, 201);
    const qaRegistration = await qaRegistrationResponse.json();
    const qa = await User.findOne({ email: qaEmail });
    await Promise.all([
      Membership.create({
        user: qa._id,
        workspace: workspace._id,
        role: "qa",
        status: "active",
      }),
      Membership.create({
        user: developer._id,
        workspace: workspace._id,
        role: "developer",
        status: "active",
      }),
    ]);

    const bug = await createBugRecord(workspace, project, qa, {
      assignee: developer._id,
      status: "fixed",
    });
    const statusPath = `/api/bugs/${workspace._id}/${project._id}/${bug._id}/status`;
    const updateStatus = (body) =>
      fetch(`${apiBaseUrl}${statusPath}`, {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${qaRegistration.token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      });

    const confirmationResponse = await updateStatus({ status: "closed" });
    const confirmationBody = await confirmationResponse.json();
    assert.equal(
      confirmationResponse.status,
      200,
      JSON.stringify(confirmationBody),
    );
    assert.equal((await Bug.findById(bug._id)).status, "closed");
    assert.ok(
      await Notification.exists({
        bug: bug._id,
        recipient: developer._id,
        type: "qa_confirmed_fix",
      }),
    );
    assert.ok(
      await Notification.exists({
        bug: bug._id,
        recipient: qa._id,
        type: "status_changed",
      }),
    );

    await Bug.updateOne({ _id: bug._id }, { $set: { status: "fixed" } });
    const reopenResponse = await updateStatus({
      status: "reopened",
      note: "The issue still reproduces",
    });
    const reopenBody = await reopenResponse.json();
    assert.equal(reopenResponse.status, 200, JSON.stringify(reopenBody));
    const reopenedBug = await Bug.findById(bug._id);
    assert.equal(reopenedBug.status, "reopened");
    assert.equal(
      reopenedBug.statusHistory.at(-1).note,
      "The issue still reproduces",
    );
    assert.ok(
      await Notification.exists({
        bug: bug._id,
        recipient: developer._id,
        type: "qa_reopened",
      }),
    );
    assert.equal(
      await Notification.countDocuments({
        bug: bug._id,
        type: "status_changed",
      }),
      2,
    );
  });

  it("archives projects without orphaning or deleting their history", async () => {
    const owner = await createUser("project-archive");
    const workspace = await createWorkspace(owner);
    const project = await createProject(workspace, owner);
    const bug = await createBugRecord(workspace, project, owner);
    const comment = await Comment.create({
      bug: bug._id,
      author: owner._id,
      content: "Historical comment",
    });
    const notification = await Notification.create({
      recipient: owner._id,
      workspace: workspace._id,
      bug: bug._id,
      type: "new_comment",
      message: "Historical notification",
    });

    const res = response();
    await projectController.deleteProject(
      requestFor(workspace, project, owner),
      res,
    );

    assert.equal(res.statusCode, 200);
    assert.equal((await Project.findById(project._id)).status, "archived");
    assert.ok(await Bug.findById(bug._id));
    assert.ok(await Comment.findById(comment._id));
    assert.ok(await Notification.findById(notification._id));

    const notificationResponse = response();
    await getMyNotifications({ user: { _id: owner._id } }, notificationResponse);
    assert.equal(notificationResponse.body.count, 0);
  });

  it("rejects project creation for an inactive workspace or non-member", async () => {
    const owner = await createUser("project-owner");
    const outsider = await createUser("project-outsider");
    const workspace = await createWorkspace(owner);
    const res = response();

    await projectController.createProject(
      {
        ...requestFor(workspace, { _id: new mongoose.Types.ObjectId() }, outsider),
        body: { name: "Unauthorized project" },
      },
      res,
    );

    assert.equal(res.statusCode, 403);
    assert.equal(await Project.countDocuments({ workspace: workspace._id }), 0);

    workspace.status = "archived";
    await workspace.save();
    const archivedResponse = response();
    await projectController.createProject(
      {
        ...requestFor(workspace, { _id: new mongoose.Types.ObjectId() }, owner),
        body: { name: "Archived workspace project" },
      },
      archivedResponse,
    );

    assert.equal(archivedResponse.statusCode, 404);
    assert.equal(await Project.countDocuments({ workspace: workspace._id }), 0);
  });

  it("creates a workspace and owner membership on standalone MongoDB", async () => {
    const owner = await createUser("workspace-create");
    const res = response();

    await Workspacecontroller.createWorkspace(
      {
        user: { _id: owner._id },
        body: { name: "Controller Created Workspace" },
      },
      res,
    );

    assert.equal(res.statusCode, 201);
    assert.ok(
      await Membership.findOne({
        user: owner._id,
        workspace: res.body.data._id,
        role: "owner",
        status: "active",
      }),
    );
  });

  it("archives workspaces while preserving memberships and all related data", async () => {
    const owner = await createUser("workspace-archive");
    const workspace = await createWorkspace(owner);
    const project = await createProject(workspace, owner);
    const bug = await createBugRecord(workspace, project, owner);
    const comment = await Comment.create({
      bug: bug._id,
      author: owner._id,
      content: "Historical comment",
    });
    const attachment = await Attachment.create({
      publicId: "bugtrace/attachments/test/workspace-archive",
      url: "https://res.cloudinary.com/test/image/upload/test/workspace-archive.png",
      filename: "image.png",
      fileType: "image/png",
      resourceType: "image",
      uploadedBy: owner._id,
      workspace: workspace._id,
      project: project._id,
      bug: bug._id,
      status: "attached",
    });
    const notification = await Notification.create({
      recipient: owner._id,
      workspace: workspace._id,
      bug: bug._id,
      type: "new_comment",
      message: "Historical notification",
    });

    const res = response();
    await Workspacecontroller.DeleteWorkspace(
      requestFor(workspace, project, owner),
      res,
    );

    assert.equal(res.statusCode, 200);
    assert.equal((await Workspace.findById(workspace._id)).status, "archived");
    assert.ok(await Membership.findOne({ workspace: workspace._id }));
    assert.ok(await Project.findById(project._id));
    assert.ok(await Bug.findById(bug._id));
    assert.ok(await Comment.findById(comment._id));
    assert.ok(await Attachment.findById(attachment._id));
    assert.ok(await Notification.findById(notification._id));
  });

  it("returns membership IDs as well as user IDs for member management", async () => {
    const owner = await createUser("member-list-owner");
    const teammate = await createUser("member-list-teammate");
    const invitee = await createUser("member-list-invitee");
    const workspace = await createWorkspace(owner);
    const membership = await Membership.create({
      user: teammate._id,
      workspace: workspace._id,
      role: "developer",
      status: "active",
    });
    const pendingMembership = await Membership.create({
      user: invitee._id,
      workspace: workspace._id,
      role: "qa",
      status: "invited",
      invitationStatus: "pending",
      invitedBy: owner._id,
      invitationExpiresAt: new Date(Date.now() + 60_000),
    });

    const res = response();
    await Workspacecontroller.GetWorkspaceMembers(
      {
        params: { workspaceId: String(workspace._id) },
        query: { includeInvitations: "true" },
        user: { _id: owner._id },
      },
      res,
    );

    assert.equal(res.statusCode, 200);
    const returnedMember = res.body.data.find((member) => String(member.id) === String(teammate._id));
    assert.equal(String(returnedMember.membershipId), String(membership._id));
    const returnedInvite = res.body.data.find((member) => String(member.id) === String(invitee._id));
    assert.equal(String(returnedInvite.membershipId), String(pendingMembership._id));
    assert.equal(returnedInvite.status, "invited");
  });

  it("provides project context in notifications for frontend bug navigation", async () => {
    const owner = await createUser("notification-project-owner");
    const workspace = await createWorkspace(owner);
    const project = await createProject(workspace, owner);
    const bug = await createBugRecord(workspace, project, owner);
    await Notification.create({
      recipient: owner._id,
      workspace: workspace._id,
      bug: bug._id,
      type: "new_comment",
      message: "A comment was added",
    });

    const res = response();
    await getMyNotifications({ user: { _id: owner._id } }, res);

    assert.equal(res.statusCode, 200);
    assert.equal(String(res.body.data[0].bug.project._id), String(project._id));
  });

  it("deletes a bug and cascades comments, notifications, and Cloudinary files", async () => {
    const owner = await createUser("bug-delete");
    const workspace = await createWorkspace(owner);
    const project = await createProject(workspace, owner);
    const attachment = await Attachment.create({
      publicId: "bugtrace/attachments/test/bug-delete",
      url: "https://res.cloudinary.com/test/image/upload/test/bug-delete.png",
      filename: "image.png",
      fileType: "image/png",
      resourceType: "image",
      uploadedBy: owner._id,
      workspace: workspace._id,
      project: project._id,
      status: "uploaded",
    });
    const bug = await createBugRecord(workspace, project, owner, {
      attachments: [{
        attachmentId: attachment._id,
        publicId: attachment.publicId,
        url: attachment.url,
        filename: attachment.filename,
        fileType: attachment.fileType,
        resourceType: attachment.resourceType,
        uploadedBy: owner._id,
      }],
    });
    await Attachment.updateOne(
      { _id: attachment._id },
      { $set: { bug: bug._id, status: "attached" } },
    );
    const comment = await Comment.create({
      bug: bug._id,
      author: owner._id,
      content: "Delete with bug",
    });
    const notification = await Notification.create({
      recipient: owner._id,
      workspace: workspace._id,
      bug: bug._id,
      type: "new_comment",
      message: "Delete with bug",
    });
    const originalDestroy = cloudinary.uploader.destroy;
    let destroyCalls = 0;
    cloudinary.uploader.destroy = async () => {
      destroyCalls += 1;
      return { result: "ok" };
    };

    try {
      const res = response();
      await deleteBug(
        requestFor(workspace, project, owner, { bugId: bug._id }),
        res,
      );
      await processPendingAttachmentCleanups();
      await processPendingCascadeCleanups();

      assert.equal(res.statusCode, 200);
      assert.equal(await Bug.findById(bug._id), null);
      assert.equal(await Comment.findById(comment._id), null);
      assert.equal(await Notification.findById(notification._id), null);
      assert.equal((await Attachment.findById(attachment._id)).status, "cleaned");
      assert.equal((await CascadeCleanup.findOne({ bugId: bug._id })).status, "completed");
      assert.equal(destroyCalls, 1);
    } finally {
      cloudinary.uploader.destroy = originalDestroy;
    }
  });

  it("keeps failed Cloudinary cleanup retryable and idempotent", async () => {
    const owner = await createUser("cloudinary-retry");
    const workspace = await createWorkspace(owner);
    const project = await createProject(workspace, owner);
    const attachment = await Attachment.create({
      publicId: "bugtrace/attachments/test/cloudinary-retry",
      url: "https://res.cloudinary.com/test/image/upload/test/cloudinary-retry.png",
      filename: "image.png",
      fileType: "image/png",
      resourceType: "image",
      uploadedBy: owner._id,
      workspace: workspace._id,
      project: project._id,
      status: "uploaded",
    });
    const bug = await createBugRecord(workspace, project, owner, {
      attachments: [{
        attachmentId: attachment._id,
        publicId: attachment.publicId,
        url: attachment.url,
        filename: attachment.filename,
        fileType: attachment.fileType,
        resourceType: attachment.resourceType,
        uploadedBy: owner._id,
      }],
    });
    await Attachment.updateOne(
      { _id: attachment._id },
      { $set: { bug: bug._id, status: "attached" } },
    );
    const originalDestroy = cloudinary.uploader.destroy;
    let destroyCalls = 0;
    cloudinary.uploader.destroy = async () => {
      destroyCalls += 1;
      if (destroyCalls === 1) {
        throw Object.assign(new Error("provider details must not be stored"), {
          http_code: 503,
        });
      }
      return { result: "not found" };
    };

    try {
      await deleteBug(
        requestFor(workspace, project, owner, { bugId: bug._id }),
        response(),
      );

      let cleanupRecord = await Attachment.findById(attachment._id);
      assert.equal(cleanupRecord.status, "cleanup_pending");
      assert.equal(cleanupRecord.lastCleanupErrorCode, "503");
      assert.equal(await Bug.findById(bug._id), null);

      await Attachment.updateOne(
        { _id: attachment._id },
        { $set: { nextCleanupAt: new Date(0) } },
      );
      await CascadeCleanup.updateOne(
        { bugId: bug._id },
        { $set: { nextAttemptAt: new Date(0) } },
      );
      await processPendingAttachmentCleanups();
      await processPendingCascadeCleanups();

      cleanupRecord = await Attachment.findById(attachment._id);
      assert.equal(cleanupRecord.status, "cleaned");
      assert.equal((await CascadeCleanup.findOne({ bugId: bug._id })).status, "completed");
      await processPendingAttachmentCleanups();
      assert.equal(destroyCalls, 2);
    } finally {
      cloudinary.uploader.destroy = originalDestroy;
    }
  });

  it("preserves shared workspace/project/bug data when removing a member", async () => {
    const owner = await createUser("member-owner");
    const developer = await createUser("member-developer");
    const workspace = await createWorkspace(owner);
    const project = await createProject(workspace, owner);
    const membership = await Membership.create({
      user: developer._id,
      workspace: workspace._id,
      role: "developer",
      status: "active",
    });
    const bug = await createBugRecord(workspace, project, owner, {
      assignee: developer._id,
    });
    const comment = await Comment.create({
      bug: bug._id,
      author: developer._id,
      content: "Preserve this shared comment",
    });
    await Notification.create({
      recipient: developer._id,
      workspace: workspace._id,
      bug: bug._id,
      type: "bug_assigned",
      message: "Preserve shared bug",
    });

    const res = response();
    await Workspacecontroller.removeWorkspaceMember(
      requestFor(workspace, project, owner, { memberId: membership._id }),
      res,
    );

    assert.equal(res.statusCode, 200);
    assert.equal(
      (await Membership.findById(membership._id)).status,
      "inactive",
    );
    assert.equal((await Bug.findById(bug._id)).assignee, null);
    assert.ok(await Project.findById(project._id));
    assert.ok(await Bug.findById(bug._id));
    assert.ok(await Comment.findById(comment._id));
    assert.equal(await Notification.countDocuments({
      recipient: developer._id,
      workspace: workspace._id,
    }), 0);

    const retryResponse = response();
    await Workspacecontroller.removeWorkspaceMember(
      requestFor(workspace, project, owner, { memberId: membership._id }),
      retryResponse,
    );
    assert.equal(retryResponse.statusCode, 200);
    assert.ok(await Bug.findById(bug._id));
    assert.ok(await Comment.findById(comment._id));
  });

  it("rejects cross-workspace bug and comment references", async () => {
    const owner = await createUser("cross-workspace");
    const workspace = await createWorkspace(owner);
    const otherWorkspace = await createWorkspace(owner);
    const project = await createProject(otherWorkspace, owner);
    const otherBug = await createBugRecord(otherWorkspace, project, owner);

    const bugResponse = response();
    await createBug(
      requestFor(workspace, project, owner, {
        body: {
          title: "Bad reference",
          description: "Description",
          expectedResult: "Expected",
          actualResult: "Actual",
        },
      }),
      bugResponse,
    );

    const commentResponse = response();
    await createComment(
      {
        ...requestFor(workspace, project, owner, {
          bugId: otherBug._id,
          body: { content: "Cross-workspace comment" },
        }),
      },
      commentResponse,
    );

    assert.equal(bugResponse.statusCode, 404);
    assert.equal(commentResponse.statusCode, 404);
    assert.equal(await Bug.countDocuments({ workspace: workspace._id }), 0);
    assert.equal(await Comment.countDocuments({ bug: otherBug._id }), 0);
  });

  it("blocks project-scoped access after the project is archived", async () => {
    const owner = await createUser("archived-project-access");
    const workspace = await createWorkspace(owner);
    const project = await createProject(workspace, owner);
    project.status = "archived";
    await project.save();

    const res = response();
    let nextCalled = false;
    await requireActiveProject(
      {
        params: {
          workspaceId: String(workspace._id),
          projectId: String(project._id),
        },
      },
      res,
      () => {
        nextCalled = true;
      },
    );

    assert.equal(nextCalled, false);
    assert.equal(res.statusCode, 404);
  });

  it("rejects removed or non-developer assignees and preserves the bug", async () => {
    const owner = await createUser("invalid-assignee-owner");
    const removedDeveloper = await createUser("invalid-assignee");
    const workspace = await createWorkspace(owner);
    const project = await createProject(workspace, owner);
    const bug = await createBugRecord(workspace, project, owner);
    await Membership.create({
      user: removedDeveloper._id,
      workspace: workspace._id,
      role: "developer",
      status: "inactive",
    });

    const res = response();
    await assignBug(
      requestFor(workspace, project, owner, {
        bugId: bug._id,
        body: { assigneeId: removedDeveloper._id },
      }),
      res,
    );

    assert.equal(res.statusCode, 400);
    assert.equal((await Bug.findById(bug._id)).assignee, null);
    assert.equal(await Notification.countDocuments({ bug: bug._id }), 0);
  });

  it("returns an idempotent success for concurrent duplicate bug deletion", async () => {
    const owner = await createUser("duplicate-bug-delete");
    const workspace = await createWorkspace(owner);
    const project = await createProject(workspace, owner);
    const bug = await createBugRecord(workspace, project, owner);

    const responses = [response(), response()];
    await Promise.all(
      responses.map((res) =>
        deleteBug(
          requestFor(workspace, project, owner, { bugId: bug._id }),
          res,
        ),
      ),
    );

    assert.ok(responses.every((res) => res.statusCode === 200));
    assert.equal(await Bug.findById(bug._id), null);
    assert.equal(await CascadeCleanup.countDocuments({ bugId: bug._id }), 1);
    await processBugCascadeCleanup(
      (await CascadeCleanup.findOne({ bugId: bug._id }))._id,
    );
    assert.equal((await CascadeCleanup.findOne({ bugId: bug._id })).status, "completed");
  });

  it("does not leave a removed developer assigned during a concurrent assignment", async () => {
    const owner = await createUser("race-owner");
    const developer = await createUser("race-developer");
    const workspace = await createWorkspace(owner);
    const project = await createProject(workspace, owner);
    const membership = await Membership.create({
      user: developer._id,
      workspace: workspace._id,
      role: "developer",
      status: "active",
    });
    const bug = await createBugRecord(workspace, project, owner);
    const assignmentResponse = response();
    const removalResponse = response();

    await Promise.all([
      assignBug(
        requestFor(workspace, project, owner, {
          bugId: bug._id,
          body: { assigneeId: developer._id },
        }),
        assignmentResponse,
      ),
      Workspacecontroller.removeWorkspaceMember(
        requestFor(workspace, project, owner, { memberId: membership._id }),
        removalResponse,
      ),
    ]);

    assert.ok([200, 400, 409].includes(assignmentResponse.statusCode));
    assert.equal(removalResponse.statusCode, 200);
    assert.equal((await Membership.findById(membership._id)).status, "inactive");
    assert.equal((await Bug.findById(bug._id)).assignee, null);
    assert.equal(await Notification.countDocuments({
      recipient: developer._id,
      workspace: workspace._id,
    }), 0);
  });

  it("claims uploaded attachments only for their original workspace and project", async () => {
    const owner = await createUser("attachment-scope");
    const workspace = await createWorkspace(owner);
    const project = await createProject(workspace, owner);
    const otherWorkspace = await createWorkspace(owner);
    const otherProject = await createProject(otherWorkspace, owner);
    const attachment = await Attachment.create({
      publicId: "bugtrace/attachments/test/attachment-scope",
      url: "https://res.cloudinary.com/test/image/upload/test/attachment-scope.png",
      filename: "image.png",
      fileType: "image/png",
      resourceType: "image",
      uploadedBy: owner._id,
      workspace: otherWorkspace._id,
      project: otherProject._id,
      status: "uploaded",
    });

    const res = response();
    await createBug(
      requestFor(workspace, project, owner, {
        body: {
          title: "Invalid attachment context",
          description: "Description",
          expectedResult: "Expected",
          actualResult: "Actual",
          attachments: [{ attachmentId: String(attachment._id) }],
        },
      }),
      res,
    );

    assert.equal(res.statusCode, 400);
    assert.equal(await Bug.countDocuments({ workspace: workspace._id }), 0);
    assert.equal((await Attachment.findById(attachment._id)).status, "uploaded");
  });

  it("claims registered attachments once and persists trusted metadata", async () => {
    const owner = await createUser("valid-attachment");
    const workspace = await createWorkspace(owner);
    const project = await createProject(workspace, owner);
    const attachment = await Attachment.create({
      publicId: "bugtrace/attachments/test/valid-attachment",
      url: "https://res.cloudinary.com/test/image/upload/bugtrace/attachments/test/valid-attachment.png",
      filename: "trusted.png",
      fileType: "image/png",
      resourceType: "image",
      uploadedBy: owner._id,
      workspace: workspace._id,
      project: project._id,
      status: "uploaded",
    });
    const bugRequest = requestFor(workspace, project, owner, {
      body: {
        title: "Bug with attachment",
        description: "Description",
        expectedResult: "Expected",
        actualResult: "Actual",
        attachments: [{
          attachmentId: String(attachment._id),
          url: "https://attacker.invalid/replace.png",
          filename: "untrusted.png",
        }],
      },
    });
    const res = response();
    await createBug(bugRequest, res);

    assert.equal(res.statusCode, 201);
    assert.equal(res.body.data.attachments[0].url, attachment.url);
    assert.equal(res.body.data.attachments[0].filename, "trusted.png");
    assert.equal(
      (await Attachment.findById(attachment._id)).status,
      "attached",
    );

    const duplicateResponse = response();
    await createBug(bugRequest, duplicateResponse);
    assert.equal(duplicateResponse.statusCode, 400);
    assert.equal(await Bug.countDocuments({ workspace: workspace._id }), 1);
  });

  it("retains a Cloudinary file that is still referenced by another bug", async () => {
    const owner = await createUser("shared-attachment");
    const workspace = await createWorkspace(owner);
    const project = await createProject(workspace, owner);
    const publicId = "bugtrace/attachments/test/shared";
    const url = "https://res.cloudinary.com/test/image/upload/bugtrace/attachments/test/shared.png";
    const attachment = await Attachment.create({
      publicId,
      url,
      filename: "shared.png",
      fileType: "image/png",
      resourceType: "image",
      uploadedBy: owner._id,
      workspace: workspace._id,
      project: project._id,
      status: "uploaded",
    });
    const bugToDelete = await createBugRecord(workspace, project, owner, {
      attachments: [{
        attachmentId: attachment._id,
        publicId,
        url,
        filename: "shared.png",
        fileType: "image/png",
        resourceType: "image",
        uploadedBy: owner._id,
      }],
    });
    await Attachment.updateOne(
      { _id: attachment._id },
      { $set: { bug: bugToDelete._id, status: "attached" } },
    );
    await createBugRecord(workspace, project, owner, {
      attachments: [{
        publicId,
        url,
        filename: "shared.png",
        fileType: "image/png",
        resourceType: "image",
        uploadedBy: owner._id,
      }],
    });
    const originalDestroy = cloudinary.uploader.destroy;
    let destroyCalls = 0;
    cloudinary.uploader.destroy = async () => {
      destroyCalls += 1;
      return { result: "ok" };
    };

    try {
      await deleteBug(
        requestFor(workspace, project, owner, { bugId: bugToDelete._id }),
        response(),
      );
      const retained = await Attachment.findById(attachment._id);
      assert.equal(retained.status, "retained");
      assert.equal(retained.bug, null);
      assert.equal(destroyCalls, 0);
    } finally {
      cloudinary.uploader.destroy = originalDestroy;
    }
  });

  it("registers Cloudinary uploads with their authenticated workspace context", async () => {
    const owner = await createUser("attachment-upload");
    const workspace = await createWorkspace(owner);
    const project = await createProject(workspace, owner);
    const originalUploadStream = cloudinary.uploader.upload_stream;
    const { PassThrough } = await import("stream");
    cloudinary.uploader.upload_stream = (_options, callback) => {
      const stream = new PassThrough();
      setImmediate(() => callback(null, {
        public_id: "bugtrace/attachments/test/registered-upload",
        secure_url: "https://res.cloudinary.com/test/image/upload/test/registered-upload.png",
      }));
      return stream;
    };

    try {
      const res = response();
      await uploadAttachments(
        {
          params: {
            workspaceId: String(workspace._id),
            projectId: String(project._id),
          },
          user: { _id: owner._id },
          files: [{
            buffer: Buffer.from("file"),
            originalname: "upload.png",
            mimetype: "image/png",
          }],
        },
        res,
      );

      const attachment = await Attachment.findOne({
        publicId: "bugtrace/attachments/test/registered-upload",
      });
      assert.equal(res.statusCode, 200);
      assert.equal(String(attachment.workspace), String(workspace._id));
      assert.equal(String(attachment.project), String(project._id));
      assert.equal(String(attachment.uploadedBy), String(owner._id));
      assert.equal(String(res.body.data[0].attachmentId), String(attachment._id));
    } finally {
      cloudinary.uploader.upload_stream = originalUploadStream;
    }
  });
});
