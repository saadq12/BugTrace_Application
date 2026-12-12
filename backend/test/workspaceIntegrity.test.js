import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import mongoose from "mongoose";
import Workspace from "../src/models/workspace.model.js";
import Membership from "../src/models/membership.model.js";
import Project from "../src/models/projects.model.js";
import Bug from "../src/models/bugs.model.js";
import Notification from "../src/models/notification.model.js";
import User from "../src/models/user.model.js";
import { Workspacecontroller } from "../src/controllers/workspaceController.js";
import {
  getWorkspaceBugs,
  updateBugStatus,
} from "../src/controllers/bugController.js";
import {
  getMyNotifications,
  markNotificationAsRead,
} from "../src/controllers/notificationController.js";
import {
  requireActiveProject,
  requireActiveWorkspace,
  requireActiveWorkspaceMember,
} from "../src/middleware/workspaceAccessMiddleware.js";

const originalMethods = [];

const stub = (target, method, implementation) => {
  originalMethods.push([target, method, target[method]]);
  target[method] = implementation;
};

afterEach(() => {
  for (const [target, method, original] of originalMethods.splice(0)) {
    target[method] = original;
  }
});

const response = () => {
  const result = {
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
  };

  return result;
};

test("workspace deletion archives the workspace instead of deleting records", async () => {
  const workspaceId = "64b000000000000000000001";
  const workspace = {
    _id: workspaceId,
    status: "active",
    saved: false,
    async save() {
      this.saved = true;
    },
  };
  stub(Workspace, "findById", async () => workspace);
  stub(Membership, "findOne", async () => ({
    role: "owner",
    status: "active",
  }));
  stub(Workspace, "findByIdAndDelete", async () => {
    throw new Error("Physical deletion must not be used");
  });

  const res = response();
  await Workspacecontroller.DeleteWorkspace(
    {
      params: { workspaceId },
      user: { _id: "64b000000000000000000002" },
    },
    res,
  );

  assert.equal(res.statusCode, 200);
  assert.equal(res.body.message, "Workspace archived successfully");
  assert.equal(workspace.status, "archived");
  assert.equal(workspace.saved, true);
});

test("active workspace membership is matched to both user and requested workspace", async () => {
  const workspaceId = "64b000000000000000000011";
  const userId = "64b000000000000000000012";
  let membershipFilter;
  stub(Workspace, "findOne", async (filter) => ({
    _id: filter._id,
    status: "active",
  }));
  stub(Membership, "findOne", async (filter) => {
    membershipFilter = filter;
    return null;
  });

  const req = {
    params: { workspaceId },
    user: { _id: userId },
  };
  const res = response();
  let nextCalled = false;
  await requireActiveWorkspaceMember(req, res, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, false);
  assert.equal(res.statusCode, 403);
  assert.deepEqual(membershipFilter, {
    user: userId,
    workspace: workspaceId,
    status: "active",
  });
});

test("archived or missing workspaces are rejected before membership access", async () => {
  const workspaceId = "64b000000000000000000021";
  let membershipQueryCount = 0;
  stub(Workspace, "findOne", async () => null);
  stub(Membership, "findOne", async () => {
    membershipQueryCount += 1;
    return null;
  });

  const res = response();
  let nextCalled = false;
  await requireActiveWorkspace(
    { params: { workspaceId } },
    res,
    () => {
      nextCalled = true;
    },
  );

  assert.equal(nextCalled, false);
  assert.equal(res.statusCode, 404);
  assert.equal(membershipQueryCount, 0);
});

test("project lookup is scoped to the requested workspace", async () => {
  const workspaceId = "64b000000000000000000031";
  const projectId = "64b000000000000000000032";
  let projectFilter;
  stub(Project, "findOne", async (filter) => {
    projectFilter = filter;
    return null;
  });

  const res = response();
  await requireActiveProject(
    { params: { workspaceId, projectId } },
    res,
    () => assert.fail("A project from another workspace must not pass"),
  );

  assert.deepEqual(projectFilter, {
    _id: projectId,
    workspace: workspaceId,
    status: "active",
  });
  assert.equal(res.statusCode, 404);
});

test("notification listing is limited to active workspaces", async () => {
  const userId = "64b000000000000000000041";
  const activeWorkspaceId = "64b000000000000000000042";
  const archivedWorkspaceId = "64b000000000000000000043";
  const activeProjectId = "64b000000000000000000044";
  const activeBugId = "64b000000000000000000045";
  let workspaceFilter;
  let notificationFilter;
  stub(Membership, "find", (filter) => ({
    select: async () => filter.status === "invited"
      ? []
      : [
          { workspace: activeWorkspaceId },
          { workspace: archivedWorkspaceId },
        ],
  }));
  stub(Workspace, "find", (filter) => {
    workspaceFilter = filter;
    return {
      select: async () => [{ _id: activeWorkspaceId }],
    };
  });
  stub(Project, "find", () => ({
    distinct: async () => [activeProjectId],
  }));
  stub(Bug, "find", () => ({
    distinct: async () => [activeBugId],
  }));
  stub(Notification, "find", (filter) => {
    notificationFilter = filter;
    const query = {
      populate() {
        return query;
      },
      sort: async () => [],
    };
    return query;
  });

  const res = response();
  await getMyNotifications({ user: { _id: userId } }, res);

  assert.equal(res.statusCode, 200);
  assert.deepEqual(workspaceFilter, {
    _id: { $in: [activeWorkspaceId, archivedWorkspaceId] },
    status: "active",
  });
  assert.deepEqual(notificationFilter, {
    recipient: userId,
    workspace: { $in: [activeWorkspaceId] },
    $or: [{ bug: null }, { bug: { $in: [activeBugId] } }],
    type: { $ne: "workspace_invitation" },
  });
});

test("notification reads are scoped to the authenticated recipient", async () => {
  const userId = "64b000000000000000000051";
  const workspaceId = "64b000000000000000000052";
  const projectId = "64b000000000000000000054";
  const bugId = "64b000000000000000000055";
  const notificationId = "64b000000000000000000053";
  let notificationFilter;
  stub(Membership, "find", (filter) => ({
    select: async () => filter.status === "invited" ? [] : [{ workspace: workspaceId }],
  }));
  stub(Workspace, "find", () => ({
    select: async () => [{ _id: workspaceId }],
  }));
  stub(Project, "find", () => ({
    distinct: async () => [projectId],
  }));
  stub(Bug, "find", () => ({
    distinct: async () => [bugId],
  }));
  stub(Notification, "findOne", async (filter) => {
    notificationFilter = filter;
    return null;
  });

  const res = response();
  await markNotificationAsRead(
    {
      params: { notificationId },
      user: { _id: userId },
    },
    res,
  );

  assert.equal(res.statusCode, 404);
  assert.deepEqual(notificationFilter, {
    _id: notificationId,
    recipient: userId,
    workspace: { $in: [workspaceId] },
    $or: [{ bug: null }, { bug: { $in: [bugId] } }],
    type: { $ne: "workspace_invitation" },
  });
});

test("owner invitation creates an invited membership and recipient notification", async () => {
  const workspaceId = "64b000000000000000000061";
  const ownerId = "64b000000000000000000062";
  const recipientId = "64b000000000000000000063";
  let membershipRecord;
  let notificationWrite;
  stub(Membership, "findOne", async (filter) =>
    filter.role ? { role: "owner" } : null,
  );
  stub(User, "findOne", async (filter) => {
    assert.deepEqual(filter, { email: "qa@test.com" });
    return { _id: recipientId };
  });
  stub(Membership.prototype, "save", async function save() {
    membershipRecord = this;
    return this;
  });
  stub(Notification, "findOne", async () => null);
  stub(Notification, "findOneAndUpdate", async (filter, update) => {
    notificationWrite = { filter, update };
    return {};
  });

  const res = response();
  await Workspacecontroller.inviteWorkspaceMember(
    {
      params: { workspaceId },
      user: { _id: ownerId, name: "Workspace Owner" },
      workspace: { _id: workspaceId, name: "QA workspace" },
      body: { email: " QA@TEST.COM ", role: "qa" },
    },
    res,
  );

  assert.equal(res.statusCode, 201);
  assert.equal(membershipRecord.user.toString(), recipientId);
  assert.equal(membershipRecord.workspace.toString(), workspaceId);
  assert.equal(membershipRecord.role, "qa");
  assert.equal(membershipRecord.status, "invited");
  assert.equal(membershipRecord.invitationStatus, "pending");
  assert.equal(membershipRecord.invitedBy.toString(), ownerId);
  assert.ok(membershipRecord.invitationExpiresAt > new Date());
  assert.equal(notificationWrite.update.$set.recipient.toString(), recipientId);
  assert.equal(notificationWrite.update.$set.workspace.toString(), workspaceId);
  assert.equal(notificationWrite.update.$set.inviter.toString(), ownerId);
  assert.equal(notificationWrite.update.$set.message, "Workspace Owner invited you to QA workspace as qa.");
});

test("only owners and managers can create invitations", async () => {
  let userLookupCount = 0;
  stub(Membership, "findOne", async () => null);
  stub(User, "findOne", async () => {
    userLookupCount += 1;
    return { _id: "64b000000000000000000072" };
  });

  const res = response();
  await Workspacecontroller.inviteWorkspaceMember(
    {
      params: { workspaceId: "64b000000000000000000071" },
      user: { _id: "64b000000000000000000073" },
      body: { email: "qa@test.com", role: "qa" },
    },
    res,
  );

  assert.equal(res.statusCode, 403);
  assert.equal(userLookupCount, 0);
});

test("duplicate active or pending memberships cannot be invited again", async () => {
  const existingMembership = {
    status: "invited",
    invitationExpiresAt: new Date(Date.now() + 60_000),
  };
  let lookupCount = 0;
  let notificationWriteCount = 0;
  stub(Membership, "findOne", async () =>
    lookupCount++ === 0 ? { role: "owner" } : existingMembership,
  );
  stub(User, "findOne", async () => ({ _id: "64b000000000000000000082" }));
  stub(Notification, "findOneAndUpdate", async () => {
    notificationWriteCount += 1;
  });

  const res = response();
  await Workspacecontroller.inviteWorkspaceMember(
    {
      params: { workspaceId: "64b000000000000000000081" },
      user: { _id: "64b000000000000000000083" },
      workspace: { name: "QA workspace" },
      body: { email: "qa@test.com", role: "qa" },
    },
    res,
  );

  assert.equal(res.statusCode, 409);
  assert.equal(notificationWriteCount, 0);
});

test("the invited recipient can atomically accept without changing the assigned role", async () => {
  const recipientId = "64b000000000000000000091";
  const workspaceId = "64b000000000000000000092";
  const membershipId = "64b000000000000000000093";
  let update;
  let filter;
  let deletedNotification;
  stub(Membership, "findOneAndUpdate", async (query, fields) => {
    filter = query;
    update = fields;
    return { _id: membershipId, status: "active", role: "qa" };
  });
  stub(Notification, "deleteOne", async (query) => {
    deletedNotification = query;
  });

  const res = response();
  await Workspacecontroller.acceptWorkspaceInvitation(
    { params: { workspaceId }, user: { _id: recipientId } },
    res,
  );

  assert.equal(res.statusCode, 200);
  assert.equal(filter.user, recipientId);
  assert.equal(filter.workspace, workspaceId);
  assert.equal(filter.status, "invited");
  assert.equal(update.$set.status, "active");
  assert.equal(update.$set.invitationStatus, "accepted");
  assert.equal(res.body.data.role, "qa");
  assert.equal(deletedNotification.recipient, recipientId);
  assert.equal(deletedNotification.invitation, membershipId);
});

test("a different user cannot accept another recipient's invitation", async () => {
  const recipientId = "64b0000000000000000000a1";
  let updateFilter;
  stub(Membership, "findOneAndUpdate", async (filter) => {
    updateFilter = filter;
    return null;
  });
  stub(Membership, "findOne", async () => null);

  const res = response();
  await Workspacecontroller.acceptWorkspaceInvitation(
    {
      params: { workspaceId: "64b0000000000000000000a2" },
      user: { _id: recipientId },
    },
    res,
  );

  assert.equal(res.statusCode, 404);
  assert.equal(updateFilter.user, recipientId);
});

test("declined invitations cannot be accepted again", async () => {
  stub(Membership, "findOneAndUpdate", async () => null);
  stub(Membership, "findOne", async () => ({
    status: "inactive",
    invitationStatus: "declined",
  }));

  const res = response();
  await Workspacecontroller.acceptWorkspaceInvitation(
    {
      params: { workspaceId: "64b0000000000000000000b1" },
      user: { _id: "64b0000000000000000000b2" },
    },
    res,
  );

  assert.equal(res.statusCode, 409);
  assert.match(res.body.message, /declined/);
});

test("decline changes only a pending invitation to inactive", async () => {
  let filter;
  let update;
  stub(Membership, "findOneAndUpdate", async (query, fields) => {
    filter = query;
    update = fields;
    return { _id: "64b0000000000000000000c1", status: "inactive" };
  });
  stub(Notification, "deleteOne", async () => ({}));

  const res = response();
  await Workspacecontroller.declineWorkspaceInvitation(
    {
      params: { workspaceId: "64b0000000000000000000c2" },
      user: { _id: "64b0000000000000000000c3" },
    },
    res,
  );

  assert.equal(res.statusCode, 200);
  assert.equal(filter.user, "64b0000000000000000000c3");
  assert.equal(filter.invitationStatus.$in[0], "pending");
  assert.equal(update.$set.status, "inactive");
  assert.equal(update.$set.invitationStatus, "declined");
});

test("expired invitations are transitioned and cannot be accepted", async () => {
  let expirationUpdate;
  stub(Membership, "findOneAndUpdate", async () => null);
  stub(Membership, "findOne", async () => ({
    _id: "64b0000000000000000000d1",
    status: "invited",
    invitationStatus: "pending",
    invitationExpiresAt: new Date(Date.now() - 60_000),
  }));
  stub(Membership, "updateOne", async (filter, update) => {
    expirationUpdate = { filter, update };
  });
  stub(Notification, "deleteOne", async () => ({}));

  const res = response();
  await Workspacecontroller.acceptWorkspaceInvitation(
    {
      params: { workspaceId: "64b0000000000000000000d2" },
      user: { _id: "64b0000000000000000000d3" },
    },
    res,
  );

  assert.equal(res.statusCode, 410);
  assert.equal(expirationUpdate.update.$set.invitationStatus, "expired");
  assert.equal(expirationUpdate.update.$set.status, "inactive");
});

test("pending invitation notifications are visible only to their intended recipient", async () => {
  const recipientId = "64b0000000000000000000e1";
  const otherUserId = "64b0000000000000000000e2";
  const workspaceId = "64b0000000000000000000e3";
  const membershipId = "64b0000000000000000000e4";
  const inviterId = "64b0000000000000000000e6";
  const invitationNotification = {
    _id: "64b0000000000000000000e5",
    type: "workspace_invitation",
    recipient: recipientId,
    createdAt: new Date(),
  };
  const invitationFilters = [];
  stub(Membership, "find", (filter) => ({
    select: async () => filter.status === "active"
      ? []
      : filter.user === recipientId
        ? [{ _id: membershipId, workspace: workspaceId, role: "qa", invitedBy: inviterId }]
        : [],
  }));
  stub(Workspace, "find", () => ({
    select: async () => [{ _id: workspaceId, name: "Invitation workspace" }],
  }));
  let repairedNotification;
  stub(Notification, "updateOne", async (filter, update) => {
    repairedNotification = { filter, update };
    return { upsertedCount: 1 };
  });
  stub(Notification, "find", (filter) => {
    if (filter.type === "workspace_invitation") invitationFilters.push(filter);
    const query = {
      populate() {
        return query;
      },
      sort: async () =>
        filter.type === "workspace_invitation" ? [invitationNotification] : [],
    };
    return query;
  });

  const recipientResponse = response();
  await getMyNotifications({ user: { _id: recipientId } }, recipientResponse);
  const otherResponse = response();
  await getMyNotifications({ user: { _id: otherUserId } }, otherResponse);

  assert.equal(recipientResponse.body.count, 1);
  assert.equal(recipientResponse.body.data[0], invitationNotification);
  assert.equal(otherResponse.body.count, 0);
  assert.equal(invitationFilters.length, 1);
  assert.equal(invitationFilters[0].recipient, recipientId);
  assert.deepEqual(invitationFilters[0].invitation, { $in: [membershipId] });
  assert.deepEqual(invitationFilters[0].workspace, { $in: [workspaceId] });
  assert.equal(repairedNotification.filter.invitation, membershipId);
  assert.equal(repairedNotification.update.$setOnInsert.recipient, recipientId);
  assert.equal(repairedNotification.update.$setOnInsert.inviter, inviterId);
  assert.equal(
    repairedNotification.update.$setOnInsert.message,
    "You have been invited to Invitation workspace as qa.",
  );
});

test("workspace bug listing only queries active projects in the authorized workspace", async () => {
  const workspaceId = "64b000000000000000000101";
  const projectId = "64b000000000000000000102";
  const userId = "64b000000000000000000103";
  let bugFilter;
  stub(Membership, "findOne", async () => ({ status: "active" }));
  stub(Project, "find", (filter) => {
    assert.deepEqual(filter, { workspace: workspaceId, status: "active" });
    return { select: async () => [{ _id: projectId }] };
  });
  stub(Bug, "countDocuments", async (filter) => {
    bugFilter = filter;
    return 0;
  });
  stub(Bug, "find", (filter) => {
    bugFilter = filter;
    const query = {
      populate() { return query; },
      sort() { return query; },
      skip() { return query; },
      limit: async () => [],
    };
    return query;
  });

  const res = response();
  await getWorkspaceBugs(
    {
      params: { workspaceId },
      user: { _id: userId },
      query: { search: "timeout", status: "new", page: "2", limit: "5" },
    },
    res,
  );

  assert.equal(res.statusCode, 200);
  assert.equal(bugFilter.workspace, workspaceId);
  assert.deepEqual(bugFilter.project, { $in: [projectId] });
  assert.equal(bugFilter.status, "new");
  assert.equal(bugFilter.title.$regex, "timeout");
  assert.deepEqual(res.body.pagination, {
    totalBugs: 0,
    currentPage: 2,
    limit: 5,
    totalPages: 0,
    hasNextPage: false,
    hasPrevPage: true,
  });
});

const setupStatusTransition = ({
  role,
  currentStatus,
  assignee,
  save,
  qaMembers,
} = {}) => {
  const workspaceId = "64b000000000000000000111";
  const projectId = "64b000000000000000000112";
  const bugId = "64b000000000000000000113";
  const actorId = "64b000000000000000000114";
  const reporterId = "64b000000000000000000115";
  const qaId = "64b000000000000000000116";
  const bug = {
    _id: bugId,
    reference: "BUG-VERIFY",
    title: "Verification bug",
    workspace: workspaceId,
    project: projectId,
    reporter: reporterId,
    assignee: assignee ?? actorId,
    status: currentStatus,
    statusHistory: [],
    async save() {
      if (save) return save();
      return this;
    },
  };
  const notifications = [];
  let deletedNotifications;
  stub(mongoose.connection, "getClient", () => ({
    topology: { description: { type: "Single" } },
  }));
  stub(Membership, "findOne", async () => ({ role, status: "active" }));
  stub(Membership, "exists", async () => true);
  stub(Membership, "find", () => ({
    select: async () => qaMembers ?? [{ user: qaId }],
  }));
  stub(Bug, "findOne", async () => bug);
  stub(Project, "findOne", async () => ({ name: "Verification project" }));
  stub(Notification, "create", async (documents) => {
    notifications.push(...documents);
    return documents.map((document, index) => ({
      ...document,
      _id: `notification-${index}`,
    }));
  });
  stub(Notification, "deleteMany", async (filter) => {
    deletedNotifications = filter;
    return {};
  });

  return {
    bug,
    notifications,
    deletedNotifications: () => deletedNotifications,
    request: (status, note) => ({
      params: { workspaceId, projectId, bugId },
      user: { _id: actorId, name: "Workflow actor" },
      body: { status, ...(note !== undefined ? { note } : {}) },
    }),
    actorId,
  };
};

test("assigned developers mark bugs fixed, record the actor and notify QA", async () => {
  const { bug, notifications, request, actorId } = setupStatusTransition({
    role: "developer",
    currentStatus: "in_progress",
  });
  const res = response();

  await updateBugStatus(request("fixed", "Patched the null check."), res);

  assert.equal(res.statusCode, 200);
  assert.equal(bug.status, "fixed");
  assert.equal(bug.statusHistory[0].changedBy, actorId);
  assert.equal(bug.statusHistory[0].status, "fixed");
  assert.ok(bug.statusHistory[0].changedAt instanceof Date);
  assert.equal(bug.statusHistory[0].note, "Patched the null check.");
  const readyForQa = notifications.find((item) => item.type === "bug_ready_for_qa");
  assert.ok(readyForQa);
  assert.match(readyForQa.message, /Workflow actor.*BUG-VERIFY.*Verification bug.*Verification project/);
  assert.ok(notifications.some((item) => item.type === "status_changed"));

  const notificationCount = notifications.length;
  const repeatedRequest = response();
  await updateBugStatus(request("fixed"), repeatedRequest);
  assert.equal(repeatedRequest.statusCode, 400);
  assert.equal(notifications.length, notificationCount);
});

test("developers cannot mark bugs fixed when no active QA can receive the notification", async () => {
  const { bug, notifications, request } = setupStatusTransition({
    role: "developer",
    currentStatus: "in_progress",
    qaMembers: [],
  });
  const res = response();

  await updateBugStatus(request("fixed"), res);

  assert.equal(res.statusCode, 409);
  assert.equal(bug.status, "in_progress");
  assert.equal(notifications.length, 0);
});

test("a developer who is not assigned cannot mark a bug fixed", async () => {
  const { bug, request } = setupStatusTransition({
    role: "developer",
    currentStatus: "in_progress",
    assignee: "64b000000000000000000118",
  });
  const res = response();

  await updateBugStatus(request("fixed"), res);

  assert.equal(res.statusCode, 403);
  assert.equal(bug.status, "in_progress");
});

test("workspace managers cannot close a fixed bug", async () => {
  const manager = setupStatusTransition({
    role: "manager",
    currentStatus: "fixed",
  });
  const managerResponse = response();
  await updateBugStatus(manager.request("closed"), managerResponse);
  assert.equal(managerResponse.statusCode, 403);
  assert.equal(manager.bug.status, "fixed");
});

test("QA confirms a fixed bug and notifies the assigned active developer", async () => {
  const qa = setupStatusTransition({
    role: "qa",
    currentStatus: "fixed",
    assignee: "64b000000000000000000119",
  });
  const res = response();

  await updateBugStatus(qa.request("closed"), res);

  assert.equal(res.statusCode, 200);
  assert.equal(qa.bug.status, "closed");
  assert.equal(qa.bug.statusHistory[0].status, "closed");
  const confirmation = qa.notifications.find((item) => item.type === "qa_confirmed_fix");
  assert.ok(confirmation);
  assert.equal(confirmation.recipient, "64b000000000000000000119");
});

test("QA reopening requires a reason and notifies the assigned developer", async () => {
  const qa = setupStatusTransition({
    role: "qa",
    currentStatus: "fixed",
    assignee: "64b000000000000000000117",
  });
  const missingReason = response();
  await updateBugStatus(qa.request("reopened"), missingReason);
  assert.equal(missingReason.statusCode, 400);
  assert.equal(qa.bug.status, "fixed");

  const reopened = response();
  await updateBugStatus(
    qa.request("reopened", "The form still loses the last field."),
    reopened,
  );
  assert.equal(reopened.statusCode, 200);
  assert.equal(qa.bug.status, "reopened");
  assert.equal(
    qa.bug.statusHistory[0].note,
    "The form still loses the last field.",
  );
  const reopeningNotification = qa.notifications.find((item) => item.type === "qa_reopened");
  assert.ok(reopeningNotification);
  assert.equal(reopeningNotification.recipient, "64b000000000000000000117");
});

test("QA can reopen an already closed bug", async () => {
  const qa = setupStatusTransition({
    role: "qa",
    currentStatus: "closed",
    assignee: "64b000000000000000000117",
  });
  const reopened = response();

  await updateBugStatus(
    qa.request("reopened", "The regression appeared again."),
    reopened,
  );

  assert.equal(reopened.statusCode, 200);
  assert.equal(qa.bug.status, "reopened");
  assert.equal(
    qa.notifications.find((item) => item.type === "qa_reopened")?.recipient,
    "64b000000000000000000117",
  );
});

test("concurrent status writes return conflict and remove their notifications", async () => {
  const { bug, request, deletedNotifications } = setupStatusTransition({
    role: "developer",
    currentStatus: "in_progress",
    save: async () => {
      const error = new Error("stale bug version");
      error.name = "VersionError";
      throw error;
    },
  });

  const res = response();
  await updateBugStatus(request("fixed"), res);

  assert.equal(res.statusCode, 409);
  assert.equal(bug.status, "fixed");
  assert.ok(deletedNotifications()?._id.$in.length);
});
